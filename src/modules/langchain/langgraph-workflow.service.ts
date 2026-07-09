import { Injectable } from '@nestjs/common';
import { Annotation, END, START, StateGraph } from '@langchain/langgraph';
import { HumanMessage } from '@langchain/core/messages';
import { StreamEvent } from '../../types/stream.types';
import {
  LlmProviderType,
  OrchestrationRequest,
  OrchestrationResult,
} from '../../types/orchestration.types';
import { generateId, generateSessionId } from '../../utils/id.util';
import { AgentsService } from '../agents/agents.service';
import { MemoryService } from '../memory/memory.service';
import { SessionContextService } from '../memory/session-context.service';
import { isArithmeticQuery } from '../tools/calculator.util';
import { isDateDayQuery } from '../tools/date-day.util';
import {
  extractTenantApplication,
  isTenantScreeningQuery,
} from '../tools/tenant-screening.util';
import { isWeatherQuery } from '../tools/weather.util';
import { LangchainToolAdapter } from './langchain-tool.adapter';
import { ModelFactoryService } from './model-factory.service';
import { WorkflowState } from './workflow-state.types';

const WorkflowAnnotation = Annotation.Root({
  query: Annotation<string>,
  resolvedQuery: Annotation<string>,
  transcriptSnippet: Annotation<string>,
  subject: Annotation<string | undefined>,
  metadata: Annotation<Record<string, unknown> | undefined>,
  agentId: Annotation<string>,
  requestId: Annotation<string>,
  sessionId: Annotation<string>,
  plan: Annotation<string>,
  needsTool: Annotation<boolean>,
  selectedToolName: Annotation<string | undefined>,
  toolResults: Annotation<
    Array<{
      toolName: string;
      input: Record<string, unknown>;
      output: string;
    }>
  >({
    reducer: (left, right) => left.concat(right),
    default: () => [],
  }),
  synthesisPrompt: Annotation<string>,
});

@Injectable()
export class LanggraphWorkflowService {
  constructor(
    private readonly agentsService: AgentsService,
    private readonly memoryService: MemoryService,
    private readonly sessionContextService: SessionContextService,
    private readonly langchainToolAdapter: LangchainToolAdapter,
    private readonly modelFactory: ModelFactoryService,
  ) {}

  async *run(
    request: OrchestrationRequest,
    signal?: AbortSignal,
  ): AsyncGenerator<StreamEvent, OrchestrationResult> {
    const startTime = Date.now();
    const requestId = generateId();
    const sessionId = generateSessionId(request.sessionId);
    const timestamp = new Date().toISOString();
    const existingContext = await this.memoryService.getContext(sessionId);
    const agent = await this.agentsService.selectAgent(request.agentId);
    const promptContext = this.sessionContextService.buildPromptContext(
      existingContext,
      request.query,
    );

    yield {
      type: 'meta',
      data: {
        requestId,
        sessionId,
        agentId: agent.id,
      },
    };

    const graph = new StateGraph(WorkflowAnnotation)
      .addNode('BuildContext', async (state) => ({
        resolvedQuery: promptContext.resolvedQuery,
        transcriptSnippet: promptContext.transcriptSnippet,
        subject: promptContext.subject,
      }))
      .addNode('PlanStep', async (state) => {
        const isCalculatorQuery = isArithmeticQuery(state.query);
        const dateDayQuery = isDateDayQuery(state.query);
        const tenantApplication = extractTenantApplication({
          application: state.metadata?.application,
        });
        const tenantScreeningQuery =
          isTenantScreeningQuery(state.query) && tenantApplication !== null;
        const weatherQuery = isWeatherQuery(state.query);
        const needsTool =
          isCalculatorQuery ||
          dateDayQuery ||
          tenantScreeningQuery ||
          weatherQuery ||
          /search|find|capital|population|currency|language|who is/i.test(
            state.query,
          );
        const selectedToolName = isCalculatorQuery
          ? 'calculator'
          : dateDayQuery
            ? 'date_day'
          : tenantScreeningQuery
            ? 'tenant_screening'
          : weatherQuery
            ? 'weather'
            : undefined;
        const plan = isCalculatorQuery
          ? 'Use the calculator tool to compute the arithmetic result, then answer.'
          : dateDayQuery
            ? 'Use the date/day tool to answer with the current calendar information.'
          : tenantScreeningQuery
            ? 'Use the tenant screening tool to evaluate the application and return the exact scoring result.'
          : weatherQuery
            ? 'Use the weather tool to look up the location forecast, then answer.'
          : needsTool
            ? 'Use available tools if they can clarify the answer, then synthesize.'
            : 'Answer directly using the available context.';

        return {
          plan,
          needsTool,
          selectedToolName,
        };
      })
      .addNode('ToolDecision', async () => ({}))
      .addNode('ToolExecution', async (state) => {
        if (!state.needsTool) {
          return {};
        }

        const tools = await this.langchainToolAdapter.createTools();
        const toolResults: WorkflowState['toolResults'] = [];
        const toolsToRun = state.selectedToolName
          ? tools.filter((tool) => tool.name === state.selectedToolName)
          : tools;

        for (const tool of toolsToRun) {
          if (signal?.aborted) {
            break;
          }

          const input = {
            query: state.resolvedQuery || state.query,
            application: state.metadata?.application,
          };
          const output = await tool.invoke(input);
          toolResults.push({
            toolName: tool.name,
            input,
            output,
          });
        }

        return { toolResults };
      })
      .addNode('ModelSynthesis', async (state) => {
        const transcript = state.transcriptSnippet
          ? `Recent transcript:\n${state.transcriptSnippet}\n`
          : '';
        const activeSubject = state.subject
          ? `Active subject: ${state.subject}\n`
          : '';
        const toolsBlock =
          state.toolResults.length > 0
            ? `Tool results:\n${state.toolResults
                .map((tool) => `${tool.toolName}: ${tool.output}`)
                .join('\n')}\n`
            : 'Tool results:\nNone\n';

        return {
          synthesisPrompt: [
            'You are a helpful orchestration agent.',
            activeSubject + transcript + toolsBlock,
            `Plan: ${state.plan}`,
            `User query: ${state.query}`,
            'Answer clearly and use the prior subject when the current question is referential.',
          ].join('\n'),
        };
      })
      .addNode('FinalAnswer', async () => ({}))
      .addEdge(START, 'BuildContext')
      .addEdge('BuildContext', 'PlanStep')
      .addEdge('PlanStep', 'ToolDecision')
      .addConditionalEdges('ToolDecision', (state) =>
        state.needsTool ? 'ToolExecution' : 'ModelSynthesis',
      )
      .addEdge('ToolExecution', 'ModelSynthesis')
      .addEdge('ModelSynthesis', 'FinalAnswer')
      .addEdge('FinalAnswer', END)
      .compile();

    const workflowState = await graph.invoke({
      query: request.query,
      resolvedQuery: request.query,
      transcriptSnippet: '',
      subject: undefined,
      metadata: request.metadata,
      agentId: agent.id,
      requestId,
      sessionId,
      plan: '',
      needsTool: false,
      selectedToolName: undefined,
      toolResults: [],
      synthesisPrompt: '',
    });

    for (const toolResult of workflowState.toolResults) {
      yield {
        type: 'tool_start',
        data: {
          toolName: toolResult.toolName,
          input: toolResult.input,
          workflowStep: 'ToolExecution',
        },
      };
      yield {
        type: 'tool_end',
        data: {
          toolName: toolResult.toolName,
          output: toolResult.output,
          workflowStep: 'ToolExecution',
        },
      };
    }

    if (
      workflowState.selectedToolName &&
      ['calculator', 'weather', 'date_day', 'tenant_screening'].includes(
        workflowState.selectedToolName,
      ) &&
      workflowState.toolResults.length > 0
    ) {
      const answer = workflowState.toolResults
        .map((tool) => tool.output)
        .join('\n');

      yield {
        type: 'token',
        data: {
          content: answer,
          workflowStep: 'ToolExecution',
        },
      };

      const updatedContext = this.sessionContextService.updateActiveContext(
        existingContext,
        request.query,
      );

      await this.memoryService.saveContext(sessionId, {
        sessionId,
        history: [
          ...(existingContext?.history ?? []),
          {
            query: request.query,
            answer,
            timestamp,
          },
        ],
        activeContext: updatedContext,
        metadata: request.metadata,
      });

      const result: OrchestrationResult = {
        requestId,
        sessionId,
        query: request.query,
        answer,
        agentId: agent.id,
        toolsUsed: workflowState.toolResults.map((tool) => tool.toolName),
        provider: LlmProviderType.Langchain,
        latencyMs: Date.now() - startTime,
        timestamp,
      };

      yield {
        type: 'done',
        data: {
          provider: result.provider,
          backend: this.modelFactory.getBackend(),
          model: this.modelFactory.getModelName(),
          toolsUsed: result.toolsUsed,
          latencyMs: result.latencyMs,
        },
      };

      return result;
    }

    let answer = '';
    const model = this.modelFactory.createChatModel({ signal });
    const modelName = this.modelFactory.getModelName();
    try {
      const stream = await model.stream(
        [new HumanMessage(workflowState.synthesisPrompt)],
        signal ? { signal } : undefined,
      );

      for await (const chunk of stream) {
        if (signal?.aborted) {
          yield {
            type: 'cancelled',
            data: { requestId },
          };
          return this.buildCancelledResult(
            request,
            requestId,
            sessionId,
            agent.id,
            workflowState.toolResults.map((tool) => tool.toolName),
            timestamp,
            startTime,
            answer,
          );
        }

        const token = this.normalizeContent(chunk.content);
        if (!token) {
          continue;
        }

        answer += token;
        yield {
          type: 'token',
          data: {
            content: token,
            workflowStep: 'ModelSynthesis',
          },
        };
      }
    } catch (error) {
      if (signal?.aborted || this.isAbortError(error)) {
        yield {
          type: 'cancelled',
          data: { requestId },
        };
        return this.buildCancelledResult(
          request,
          requestId,
          sessionId,
          agent.id,
          workflowState.toolResults.map((tool) => tool.toolName),
          timestamp,
          startTime,
          answer,
        );
      }

      throw error;
    }

    const updatedContext = this.sessionContextService.updateActiveContext(
      existingContext,
      request.query,
    );

    await this.memoryService.saveContext(sessionId, {
      sessionId,
      history: [
        ...(existingContext?.history ?? []),
        {
          query: request.query,
          answer,
          timestamp,
        },
      ],
      activeContext: updatedContext,
      metadata: request.metadata,
    });

    const result: OrchestrationResult = {
      requestId,
      sessionId,
      query: request.query,
      answer,
      agentId: agent.id,
      toolsUsed: workflowState.toolResults.map((tool) => tool.toolName),
      provider: LlmProviderType.Langchain,
      latencyMs: Date.now() - startTime,
      timestamp,
    };

    yield {
      type: 'done',
      data: {
        provider: result.provider,
        backend: this.modelFactory.getBackend(),
        model: modelName,
        toolsUsed: result.toolsUsed,
        latencyMs: result.latencyMs,
      },
    };

    return result;
  }

  private normalizeContent(content: unknown): string {
    if (typeof content === 'string') {
      return content;
    }

    if (Array.isArray(content)) {
      return content
        .map((part) => {
          if (typeof part === 'string') {
            return part;
          }
          if (
            part &&
            typeof part === 'object' &&
            'text' in part &&
            typeof part.text === 'string'
          ) {
            return part.text;
          }
          return '';
        })
        .join('');
    }
    return '';
  }

  private buildCancelledResult(
    request: OrchestrationRequest,
    requestId: string,
    sessionId: string,
    agentId: string,
    toolsUsed: string[],
    timestamp: string,
    startTime: number,
    answer: string,
  ): OrchestrationResult {
    return {
      requestId,
      sessionId,
      query: request.query,
      answer,
      agentId,
      toolsUsed,
      provider: LlmProviderType.Langchain,
      latencyMs: Date.now() - startTime,
      timestamp,
    };
  }

  private isAbortError(error: unknown): boolean {
    return error instanceof Error && error.name === 'AbortError';
  }
}

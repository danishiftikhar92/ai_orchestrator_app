import { Injectable } from '@nestjs/common';
import { IOrchestrationEngine } from '../../interfaces/orchestration-engine.interface';
import { StreamEvent } from '../../types/stream.types';
import {
  LlmProviderType,
  OrchestrationRequest,
  OrchestrationResult,
} from '../../types/orchestration.types';
import { SessionContextService } from '../memory/session-context.service';
import { AgentsService } from '../agents/agents.service';
import { LangchainAgentService } from '../langchain/langchain-agent.service';
import { LlmService } from '../llm/llm.service';
import { MemoryService } from '../memory/memory.service';
import { isArithmeticQuery } from '../tools/calculator.util';
import { isDateDayQuery } from '../tools/date-day.util';
import {
  extractTenantApplication,
  isTenantScreeningQuery,
} from '../tools/tenant-screening.util';
import { ToolsService } from '../tools/tools.service';
import { isWeatherQuery } from '../tools/weather.util';
import { generateId, generateSessionId } from '../../utils/id.util';

@Injectable()
export class OrchestrationEngineService implements IOrchestrationEngine {
  constructor(
    private readonly agentsService: AgentsService,
    private readonly toolsService: ToolsService,
    private readonly llmService: LlmService,
    private readonly memoryService: MemoryService,
    private readonly sessionContextService: SessionContextService,
    private readonly langchainAgentService: LangchainAgentService,
  ) {}

  async execute(request: OrchestrationRequest): Promise<OrchestrationResult> {
    const stream = this.executeStream(request);
    let result: IteratorResult<StreamEvent, OrchestrationResult>;

    while (true) {
      result = await stream.next();
      if (result.done) {
        return result.value;
      }
    }
  }

  async *executeStream(
    request: OrchestrationRequest,
    signal?: AbortSignal,
  ): AsyncGenerator<StreamEvent, OrchestrationResult> {
    if (this.llmService.getProviderType() === LlmProviderType.Langchain) {
      return yield* this.langchainAgentService.runStream(request, signal);
    }

    const startTime = Date.now();
    const requestId = generateId();
    const sessionId = generateSessionId(request.sessionId);
    const timestamp = new Date().toISOString();
    const existingContext = await this.memoryService.getContext(sessionId);
    const promptContext = this.sessionContextService.buildPromptContext(
      existingContext,
      request.query,
    );
    const agent = await this.agentsService.selectAgent(request.agentId);
    const toolsUsed: string[] = [];

    yield {
      type: 'meta',
      data: {
        requestId,
        sessionId,
        agentId: agent.id,
      },
    };

    await this.agentsService.executeTask({
      agentId: agent.id,
      sessionId,
      query: request.query,
      metadata: request.metadata,
    });

    const availableTools = await this.toolsService.listTools();
    if (availableTools.length > 0) {
      const tenantApplication = extractTenantApplication({
        application: request.metadata?.application,
      });
      const selectedTool = isArithmeticQuery(request.query)
        ? availableTools.find((tool) => tool.name === 'calculator')
        : isTenantScreeningQuery(request.query) && tenantApplication
          ? availableTools.find((tool) => tool.name === 'tenant_screening')
        : isDateDayQuery(request.query)
          ? availableTools.find((tool) => tool.name === 'date_day')
        : isWeatherQuery(request.query)
          ? availableTools.find((tool) => tool.name === 'weather')
          : availableTools[0];

      if (selectedTool) {
        yield {
          type: 'tool_start',
          data: {
            toolName: selectedTool.name,
            input: { query: request.query },
          },
        };

        const toolResult = await this.toolsService.invoke(selectedTool.name, {
          query: request.query,
          application: request.metadata?.application,
        });
        toolsUsed.push(selectedTool.name);

        yield {
          type: 'tool_end',
          data: {
            toolName: selectedTool.name,
            output: toolResult.output,
          },
        };

        if (
          selectedTool.name === 'calculator' ||
          selectedTool.name === 'weather' ||
          selectedTool.name === 'date_day' ||
          selectedTool.name === 'tenant_screening'
        ) {
          const answer = toolResult.output;
          yield {
            type: 'token',
            data: {
              content: answer,
            },
          };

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
            activeContext: this.sessionContextService.updateActiveContext(
              existingContext,
              request.query,
            ),
            metadata: request.metadata,
          });

          const result: OrchestrationResult = {
            requestId,
            sessionId,
            query: request.query,
            answer,
            agentId: agent.id,
            toolsUsed,
            provider: this.llmService.getProviderType(),
            latencyMs: Date.now() - startTime,
            timestamp,
          };

          yield {
            type: 'done',
            data: {
              provider: result.provider,
              toolsUsed,
              latencyMs: result.latencyMs,
            },
          };

          return result;
        }
      }
    }

    const prompt = [
      promptContext.subject
        ? `Active subject: ${promptContext.subject}`
        : undefined,
      promptContext.transcriptSnippet
        ? `Recent transcript:\n${promptContext.transcriptSnippet}`
        : undefined,
      `User query: ${promptContext.resolvedQuery}`,
      toolsUsed.length > 0
        ? `A tool was invoked before answering: ${toolsUsed.join(', ')}.`
        : 'No tools were invoked.',
    ]
      .filter(Boolean)
      .join('\n');

    const llmStream = this.llmService.streamGenerate(prompt, { signal });
    let answer = '';

    let streamResult: IteratorResult<string, Awaited<ReturnType<LlmService['generate']>>>;
    try {
      streamResult = await llmStream.next();

      while (!streamResult.done) {
        if (signal?.aborted) {
          yield {
            type: 'cancelled',
            data: { requestId },
          };
          return {
            requestId,
            sessionId,
            query: request.query,
            answer,
            agentId: agent.id,
            toolsUsed,
            provider: this.llmService.getProviderType(),
            latencyMs: Date.now() - startTime,
            timestamp,
          };
        }
        answer += streamResult.value;
        yield {
          type: 'token',
          data: {
            content: streamResult.value,
          },
        };
        streamResult = await llmStream.next();
      }
    } catch (error) {
      if (signal?.aborted || this.isAbortError(error)) {
        yield {
          type: 'cancelled',
          data: { requestId },
        };
        return {
          requestId,
          sessionId,
          query: request.query,
          answer,
          agentId: agent.id,
          toolsUsed,
          provider: this.llmService.getProviderType(),
          latencyMs: Date.now() - startTime,
          timestamp,
        };
      }

      throw error;
    }

    const llmResult = streamResult.value;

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
      activeContext: this.sessionContextService.updateActiveContext(
        existingContext,
        request.query,
      ),
      metadata: request.metadata,
    });

    const result: OrchestrationResult = {
      requestId,
      sessionId,
      query: request.query,
      answer,
      agentId: agent.id,
      toolsUsed,
      provider: llmResult.provider,
      latencyMs: Date.now() - startTime,
      timestamp,
    };

    yield {
      type: 'done',
      data: {
        provider: result.provider,
        model: llmResult.model,
        toolsUsed,
        latencyMs: result.latencyMs,
      },
    };

    return result;
  }

  private isAbortError(error: unknown): boolean {
    return error instanceof Error && error.name === 'AbortError';
  }
}

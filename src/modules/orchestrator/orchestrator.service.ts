import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CancelOrchestrationDto } from '../../dto/orchestrator/cancel-orchestration.dto';
import { OrchestratorConfigDto } from '../../dto/orchestrator/orchestrator-config.dto';
import { OrchestrationResponseDto } from '../../dto/orchestrator/orchestration-response.dto';
import { RunOrchestrationDto } from '../../dto/orchestrator/run-orchestration.dto';
import { StreamEvent } from '../../types/stream.types';
import { ActiveRunService } from './active-run.service';
import { OrchestrationEngineService } from './orchestration-engine.service';

@Injectable()
export class OrchestratorService {
  constructor(
    private readonly orchestrationEngine: OrchestrationEngineService,
    private readonly configService: ConfigService,
    private readonly activeRunService: ActiveRunService,
  ) {}

  getConfig(): OrchestratorConfigDto {
    const provider = this.configService.get<string>('llm.provider') ?? 'mock';
    return {
      provider,
      backend:
        provider === 'langchain'
          ? (this.configService.get<string>('llm.langchainModelBackend') ??
            'ollama')
          : undefined,
      model:
        provider === 'langchain' &&
        this.configService.get<string>('llm.langchainModelBackend') ===
          'openai-compatible'
          ? (this.configService.get<string>('llm.openAiCompatibleModel') ??
            'qwen2.5-7b-instruct')
          : (this.configService.get<string>('llm.defaultModel') ?? 'llama3.2'),
      defaultAgentId:
        this.configService.get<string>('orchestrator.defaultAgentId') ??
        'default-agent',
    };
  }

  async run(dto: RunOrchestrationDto): Promise<OrchestrationResponseDto> {
    const result = await this.orchestrationEngine.execute({
      query: dto.query,
      sessionId: dto.sessionId,
      agentId: dto.agentId,
      metadata: dto.metadata,
    });

    return {
      requestId: result.requestId,
      sessionId: result.sessionId,
      query: result.query,
      answer: result.answer,
      agentId: result.agentId,
      toolsUsed: result.toolsUsed,
      provider: result.provider,
      latencyMs: result.latencyMs,
      timestamp: result.timestamp,
    };
  }

  runStream(
    dto: RunOrchestrationDto,
    signal?: AbortSignal,
  ): AsyncGenerator<StreamEvent> {
    return this.orchestrationEngine.executeStream({
      query: dto.query,
      sessionId: dto.sessionId,
      agentId: dto.agentId,
      metadata: dto.metadata,
    }, signal);
  }

  cancel(dto: CancelOrchestrationDto): { cancelled: boolean } {
    return {
      cancelled: this.activeRunService.cancel(dto.requestId),
    };
  }
}

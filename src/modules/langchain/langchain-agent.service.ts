import { Injectable } from '@nestjs/common';
import {
  OrchestrationRequest,
  OrchestrationResult,
} from '../../types/orchestration.types';
import { StreamEvent } from '../../types/stream.types';
import { LanggraphWorkflowService } from './langgraph-workflow.service';

@Injectable()
export class LangchainAgentService {
  constructor(private readonly workflowService: LanggraphWorkflowService) {}

  async *runStream(
    request: OrchestrationRequest,
    signal?: AbortSignal,
  ): AsyncGenerator<StreamEvent, OrchestrationResult> {
    return yield* this.workflowService.run(request, signal);
  }
}

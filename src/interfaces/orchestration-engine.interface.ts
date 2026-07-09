import {
  OrchestrationRequest,
  OrchestrationResult,
} from '../types/orchestration.types';
import { StreamEvent } from '../types/stream.types';

export interface IOrchestrationEngine {
  execute(request: OrchestrationRequest): Promise<OrchestrationResult>;
  executeStream(
    request: OrchestrationRequest,
    signal?: AbortSignal,
  ): AsyncGenerator<StreamEvent>;
}

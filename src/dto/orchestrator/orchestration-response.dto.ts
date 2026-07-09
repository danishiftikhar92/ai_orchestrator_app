import { LlmProviderType } from '../../types/orchestration.types';

export class OrchestrationResponseDto {
  requestId!: string;
  sessionId!: string;
  query!: string;
  answer!: string;
  agentId!: string;
  toolsUsed!: string[];
  provider!: LlmProviderType;
  latencyMs!: number;
  timestamp!: string;
}

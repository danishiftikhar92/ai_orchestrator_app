export enum LlmProviderType {
  Mock = 'mock',
  Ollama = 'ollama',
  Langchain = 'langchain',
}

export interface AgentContext {
  agentId: string;
  sessionId: string;
  query: string;
  metadata?: Record<string, unknown>;
}

export interface SessionState {
  sessionId: string;
  history: Array<{
    query: string;
    answer: string;
    timestamp: string;
  }>;
  activeContext?: {
    subject?: string;
    entities?: string[];
    lastUserIntent?: string;
  };
  metadata?: Record<string, unknown>;
}

export interface OrchestrationRequest {
  query: string;
  sessionId?: string;
  agentId?: string;
  metadata?: Record<string, unknown>;
}

export interface OrchestrationResult {
  requestId: string;
  sessionId: string;
  query: string;
  answer: string;
  agentId: string;
  toolsUsed: string[];
  provider: LlmProviderType;
  latencyMs: number;
  timestamp: string;
}

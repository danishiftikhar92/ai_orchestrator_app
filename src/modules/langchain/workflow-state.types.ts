export interface WorkflowToolResult {
  toolName: string;
  input: Record<string, unknown>;
  output: string;
}

export interface WorkflowState {
  query: string;
  resolvedQuery: string;
  transcriptSnippet: string;
  subject?: string;
  metadata?: Record<string, unknown>;
  agentId: string;
  requestId: string;
  sessionId: string;
  plan: string;
  needsTool: boolean;
  selectedToolName?: string;
  toolResults: WorkflowToolResult[];
  synthesisPrompt: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
}

export interface ToolInvocationResult {
  toolName: string;
  output: string;
}

export interface IToolRegistry {
  listTools(): Promise<ToolDefinition[]>;
  invoke(toolName: string, input: Record<string, unknown>): Promise<ToolInvocationResult>;
}

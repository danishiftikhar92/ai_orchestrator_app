import { AgentContext } from '../types/orchestration.types';

export interface AgentDefinition {
  id: string;
  name: string;
  description: string;
}

export interface IAgentService {
  selectAgent(agentId?: string): Promise<AgentDefinition>;
  executeTask(context: AgentContext): Promise<{ agentId: string; prepared: boolean }>;
}

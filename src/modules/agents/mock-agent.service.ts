import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AgentDefinition,
  IAgentService,
} from '../../interfaces/agent.interface';
import { AgentContext } from '../../types/orchestration.types';

@Injectable()
export class MockAgentService implements IAgentService {
  private readonly agents: AgentDefinition[] = [
    {
      id: 'default-agent',
      name: 'Default Agent',
      description: 'General-purpose orchestration agent',
    },
    {
      id: 'research-agent',
      name: 'Research Agent',
      description: 'Agent focused on research and information gathering',
    },
  ];

  constructor(private readonly configService: ConfigService) {}

  async selectAgent(agentId?: string): Promise<AgentDefinition> {
    const defaultAgentId =
      this.configService.get<string>('orchestrator.defaultAgentId') ??
      'default-agent';
    const targetId = agentId ?? defaultAgentId;

    const agent = this.agents.find((a) => a.id === targetId);
    if (!agent) {
      return this.agents[0];
    }

    return agent;
  }

  async executeTask(
    context: AgentContext,
  ): Promise<{ agentId: string; prepared: boolean }> {
    const agent = await this.selectAgent(context.agentId);
    return { agentId: agent.id, prepared: true };
  }
}

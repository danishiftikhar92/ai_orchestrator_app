import { Inject, Injectable } from '@nestjs/common';
import { AGENT_SERVICE } from '../../common/constants/injection-tokens';
import {
  AgentDefinition,
  IAgentService,
} from '../../interfaces/agent.interface';
import { AgentContext } from '../../types/orchestration.types';

@Injectable()
export class AgentsService {
  constructor(
    @Inject(AGENT_SERVICE)
    private readonly agentService: IAgentService,
  ) {}

  selectAgent(agentId?: string): Promise<AgentDefinition> {
    return this.agentService.selectAgent(agentId);
  }

  executeTask(
    context: AgentContext,
  ): Promise<{ agentId: string; prepared: boolean }> {
    return this.agentService.executeTask(context);
  }
}

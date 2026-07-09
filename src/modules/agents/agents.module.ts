import { Module } from '@nestjs/common';
import { AGENT_SERVICE } from '../../common/constants/injection-tokens';
import { AgentsService } from './agents.service';
import { MockAgentService } from './mock-agent.service';

@Module({
  providers: [
    AgentsService,
    {
      provide: AGENT_SERVICE,
      useClass: MockAgentService,
    },
  ],
  exports: [AgentsService],
})
export class AgentsModule {}

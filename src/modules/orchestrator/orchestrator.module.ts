import { Module } from '@nestjs/common';
import { AgentsModule } from '../agents/agents.module';
import { LangchainModule } from '../langchain/langchain.module';
import { LlmModule } from '../llm/llm.module';
import { MemoryModule } from '../memory/memory.module';
import { ToolsModule } from '../tools/tools.module';
import { ActiveRunService } from './active-run.service';
import { OrchestrationEngineService } from './orchestration-engine.service';
import { OrchestratorController } from './orchestrator.controller';
import { OrchestratorService } from './orchestrator.service';

@Module({
  imports: [
    AgentsModule,
    ToolsModule,
    LlmModule,
    MemoryModule,
    LangchainModule,
  ],
  controllers: [OrchestratorController],
  providers: [ActiveRunService, OrchestratorService, OrchestrationEngineService],
  exports: [OrchestratorService],
})
export class OrchestratorModule {}

import { Module } from '@nestjs/common';
import { AgentsModule } from '../agents/agents.module';
import { MemoryModule } from '../memory/memory.module';
import { ToolsModule } from '../tools/tools.module';
import { LangchainAgentService } from './langchain-agent.service';
import { LanggraphWorkflowService } from './langgraph-workflow.service';
import { LangchainLlmProvider } from './langchain-llm.provider';
import { LangchainToolAdapter } from './langchain-tool.adapter';
import { ModelFactoryService } from './model-factory.service';

@Module({
  imports: [AgentsModule, ToolsModule, MemoryModule],
  providers: [
    LangchainToolAdapter,
    ModelFactoryService,
    LangchainLlmProvider,
    LanggraphWorkflowService,
    LangchainAgentService,
  ],
  exports: [
    LangchainToolAdapter,
    ModelFactoryService,
    LangchainLlmProvider,
    LanggraphWorkflowService,
    LangchainAgentService,
  ],
})
export class LangchainModule {}

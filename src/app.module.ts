import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import configuration from './config/configuration';
import { validate } from './config/config.validation';
import { AgentsModule } from './modules/agents/agents.module';
import { HealthModule } from './modules/health/health.module';
import { LlmModule } from './modules/llm/llm.module';
import { MemoryModule } from './modules/memory/memory.module';
import { OrchestratorModule } from './modules/orchestrator/orchestrator.module';
import { TenantScreeningModule } from './modules/tenant-screening/tenant-screening.module';
import { ToolsModule } from './modules/tools/tools.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate,
    }),
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'public'),
      exclude: ['/orchestrator*', '/health*'],
    }),
    HealthModule,
    AgentsModule,
    TenantScreeningModule,
    ToolsModule,
    LlmModule,
    MemoryModule,
    OrchestratorModule,
  ],
})
export class AppModule {}

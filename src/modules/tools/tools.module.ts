import { Module } from '@nestjs/common';
import { TOOL_REGISTRY } from '../../common/constants/injection-tokens';
import { TenantScreeningModule } from '../tenant-screening/tenant-screening.module';
import { MockToolRegistryService } from './mock-tool-registry.service';
import { ToolsService } from './tools.service';

@Module({
  imports: [TenantScreeningModule],
  providers: [
    ToolsService,
    {
      provide: TOOL_REGISTRY,
      useClass: MockToolRegistryService,
    },
  ],
  exports: [ToolsService],
})
export class ToolsModule {}

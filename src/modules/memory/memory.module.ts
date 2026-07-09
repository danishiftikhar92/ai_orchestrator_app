import { Module } from '@nestjs/common';
import { MEMORY_STORE } from '../../common/constants/injection-tokens';
import { InMemoryStoreService } from './in-memory-store.service';
import { MemoryService } from './memory.service';
import { SessionContextService } from './session-context.service';

@Module({
  providers: [
    MemoryService,
    SessionContextService,
    {
      provide: MEMORY_STORE,
      useClass: InMemoryStoreService,
    },
  ],
  exports: [MemoryService, SessionContextService],
})
export class MemoryModule {}

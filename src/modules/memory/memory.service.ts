import { Inject, Injectable } from '@nestjs/common';
import { MEMORY_STORE } from '../../common/constants/injection-tokens';
import { IMemoryStore } from '../../interfaces/memory-store.interface';
import { SessionState } from '../../types/orchestration.types';

@Injectable()
export class MemoryService {
  constructor(
    @Inject(MEMORY_STORE)
    private readonly memoryStore: IMemoryStore,
  ) {}

  getContext(sessionId: string): Promise<SessionState | null> {
    return this.memoryStore.getContext(sessionId);
  }

  saveContext(sessionId: string, state: SessionState): Promise<void> {
    return this.memoryStore.saveContext(sessionId, state);
  }
}

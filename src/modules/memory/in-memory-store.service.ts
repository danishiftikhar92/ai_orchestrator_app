import { Injectable } from '@nestjs/common';
import { IMemoryStore } from '../../interfaces/memory-store.interface';
import { SessionState } from '../../types/orchestration.types';

@Injectable()
export class InMemoryStoreService implements IMemoryStore {
  private readonly store = new Map<string, SessionState>();

  async getContext(sessionId: string): Promise<SessionState | null> {
    return this.store.get(sessionId) ?? null;
  }

  async saveContext(sessionId: string, state: SessionState): Promise<void> {
    this.store.set(sessionId, state);
  }
}

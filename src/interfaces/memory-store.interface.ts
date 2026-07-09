import { SessionState } from '../types/orchestration.types';

export interface IMemoryStore {
  getContext(sessionId: string): Promise<SessionState | null>;
  saveContext(sessionId: string, state: SessionState): Promise<void>;
}

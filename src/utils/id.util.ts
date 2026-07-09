import { randomUUID } from 'crypto';

export function generateId(): string {
  return randomUUID();
}

export function generateSessionId(existing?: string): string {
  return existing ?? randomUUID();
}

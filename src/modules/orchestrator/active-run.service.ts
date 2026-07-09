import { Injectable } from '@nestjs/common';

@Injectable()
export class ActiveRunService {
  private readonly runs = new Map<string, AbortController>();

  register(requestId: string, controller: AbortController): void {
    this.runs.set(requestId, controller);
  }

  cancel(requestId: string): boolean {
    const controller = this.runs.get(requestId);
    if (!controller) {
      return false;
    }

    controller.abort();
    this.runs.delete(requestId);
    return true;
  }

  unregister(requestId: string): void {
    this.runs.delete(requestId);
  }
}

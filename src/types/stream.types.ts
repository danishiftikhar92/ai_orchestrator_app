export type StreamEventType =
  | 'meta'
  | 'token'
  | 'tool_start'
  | 'tool_end'
  | 'done'
  | 'cancelled'
  | 'error';

export interface StreamEvent {
  type: StreamEventType;
  data: Record<string, unknown>;
}

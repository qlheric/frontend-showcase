import type {
  ChatStreamEventName,
  DonePayload,
  ErrorPayload,
  RunStartPayload,
  TokenPayload,
  ToolEndPayload,
  ToolStartPayload,
} from '#shared/chat';
import { CHAT_STREAM_EVENTS } from '#shared/chat';
import type { SseEvent } from './sse';

export type ChatStreamEvent =
  | { type: 'run_start'; data: RunStartPayload }
  | { type: 'tool_start'; data: ToolStartPayload }
  | { type: 'tool_end'; data: ToolEndPayload }
  | { type: 'token'; data: TokenPayload }
  | { type: 'done'; data: DonePayload }
  | { type: 'error'; data: ErrorPayload };

function isEventName(value: string): value is ChatStreamEventName {
  return (CHAT_STREAM_EVENTS as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidPayload(type: ChatStreamEventName, data: Record<string, unknown>): boolean {
  switch (type) {
    case 'run_start':
      return typeof data.runId === 'string' && typeof data.model === 'string';
    case 'tool_start':
      return typeof data.id === 'string' && typeof data.name === 'string' && isRecord(data.arguments);
    case 'tool_end':
      return (
        typeof data.id === 'string' &&
        (data.status === 'success' || data.status === 'error') &&
        typeof data.result === 'string'
      );
    case 'token':
      return typeof data.delta === 'string';
    case 'done':
      return data.finishReason === 'stop' || data.finishReason === 'aborted';
    case 'error':
      return typeof data.message === 'string';
    default:
      return false;
  }
}

/**
 * Turn a raw SSE frame into a typed chat stream event.
 * Unknown event names and malformed JSON are ignored (`null`).
 */
export function parseChatStreamEvent(frame: SseEvent): ChatStreamEvent | null {
  if (!isEventName(frame.event)) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(frame.data);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  if (!isValidPayload(frame.event, parsed)) return null;
  switch (frame.event) {
    case 'run_start':
      return { type: 'run_start', data: parsed as unknown as RunStartPayload };
    case 'tool_start':
      return { type: 'tool_start', data: parsed as unknown as ToolStartPayload };
    case 'tool_end':
      return { type: 'tool_end', data: parsed as unknown as ToolEndPayload };
    case 'token':
      return { type: 'token', data: parsed as unknown as TokenPayload };
    case 'done':
      return { type: 'done', data: parsed as unknown as DonePayload };
    case 'error':
      return { type: 'error', data: parsed as unknown as ErrorPayload };
  }
}

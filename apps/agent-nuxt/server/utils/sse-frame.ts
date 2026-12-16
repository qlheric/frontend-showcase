import type { ChatStreamEventName } from '#shared/chat';

/**
 * Encode one Server-Sent Events frame:
 *
 *   event: token\n
 *   data: {"delta":"你"}\n
 *   \n
 *
 * `JSON.stringify` guarantees the payload is a single line, so one `data:` field
 * is always enough for the client parser.
 */
export function formatSseEvent(name: ChatStreamEventName, data: unknown): string {
  return `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
}

/**
 * Minimal, spec-shaped Server-Sent Events parser.
 *
 * Pure string/stream handling with no DOM or framework dependencies so it can be
 * unit tested and reused for both the chat BFF stream and any future endpoint.
 */

export interface SseEvent {
  event: string;
  data: string;
  id?: string;
  retry?: number;
}

export interface SseParser {
  /** Feed a decoded text chunk (can split anywhere, including mid-line). */
  feed(chunk: string): void;
  /** Flush buffered text and dispatch a pending event at end of stream. */
  flush(): void;
  /** Drop all buffered state. */
  reset(): void;
}

export function createSseParser(onEvent: (event: SseEvent) => void): SseParser {
  let buffer = '';
  let eventName = '';
  let dataLines: string[] = [];
  let lastId: string | undefined;
  let retry: number | undefined;

  function dispatch(): void {
    const hasData = dataLines.length > 0;
    const hasName = eventName !== '';
    if (hasData || hasName) {
      if (hasData) {
        const payload: SseEvent = { event: eventName || 'message', data: dataLines.join('\n') };
        if (lastId !== undefined) payload.id = lastId;
        if (retry !== undefined) payload.retry = retry;
        onEvent(payload);
      }
    }
    eventName = '';
    dataLines = [];
    retry = undefined;
  }

  function processLine(line: string): void {
    if (line === '') {
      dispatch();
      return;
    }
    if (line.startsWith(':')) return; // comment / keep-alive

    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);

    if (field === 'event') {
      eventName = value;
    } else if (field === 'data') {
      dataLines.push(value);
    } else if (field === 'id') {
      if (!value.includes('\0')) lastId = value;
    } else if (field === 'retry') {
      const parsed = Number(value);
      if (Number.isInteger(parsed) && parsed >= 0) retry = parsed;
    }
  }

  return {
    feed(chunk: string): void {
      buffer += chunk;
      let newline = buffer.indexOf('\n');
      while (newline !== -1) {
        let line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        if (line.endsWith('\r')) line = line.slice(0, -1);
        processLine(line);
        newline = buffer.indexOf('\n');
      }
    },
    flush(): void {
      if (buffer.length > 0) {
        processLine(buffer.replace(/\r$/, ''));
        buffer = '';
      }
      dispatch();
    },
    reset(): void {
      buffer = '';
      eventName = '';
      dataLines = [];
      lastId = undefined;
      retry = undefined;
    },
  };
}

/**
 * Read a `text/event-stream` response body to completion and emit every parsed
 * event. Rejects with the stream error when the body errors (e.g. on abort).
 */
export async function readSseStream(
  stream: ReadableStream<Uint8Array>,
  onEvent: (event: SseEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  const parser = createSseParser(onEvent);
  let finished = false;

  try {
    while (true) {
      if (signal?.aborted) {
        const abortError = new Error('The stream was aborted.');
        abortError.name = 'AbortError';
        throw abortError;
      }
      const { value, done } = await reader.read();
      if (done) {
        finished = true;
        break;
      }
      if (value) parser.feed(decoder.decode(value, { stream: true }));
    }
    const tail = decoder.decode();
    if (tail) parser.feed(tail);
    parser.flush();
  } finally {
    if (!finished) {
      // Cancel the underlying source so an aborted response stops the download.
      await reader.cancel().catch(() => undefined);
    }
    reader.releaseLock();
  }
}

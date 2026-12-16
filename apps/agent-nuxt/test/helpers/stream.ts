/** Test helpers for building synthetic SSE streams. */

export interface MockSseStream {
  stream: ReadableStream<Uint8Array>;
  push: (text: string) => void;
  close: () => void;
  fail: (error: unknown) => void;
}

export function createMockSseStream(): MockSseStream {
  const encoder = new TextEncoder();
  let controllerRef: ReadableStreamDefaultController<Uint8Array> | null = null;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controllerRef = controller;
    },
  });
  return {
    stream,
    push(text: string) {
      controllerRef?.enqueue(encoder.encode(text));
    },
    close() {
      controllerRef?.close();
    },
    fail(error: unknown) {
      controllerRef?.error(error);
    },
  };
}

export function sseFrame(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

/** Minimal Response-like object; the chat store only reads `ok`, `status` and `body`. */
export function fakeStreamResponse(stream: ReadableStream<Uint8Array>, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    body: stream,
  } as unknown as Response;
}

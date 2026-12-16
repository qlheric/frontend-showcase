import { describe, expect, it } from 'vitest';
import { createSseParser, readSseStream, type SseEvent } from '~/lib/sse';
import { createMockSseStream } from './helpers/stream';

function collect(chunks: string[]): SseEvent[] {
  const events: SseEvent[] = [];
  const parser = createSseParser((event) => events.push(event));
  for (const chunk of chunks) parser.feed(chunk);
  parser.flush();
  return events;
}

describe('createSseParser', () => {
  it('parses a simple event/data frame', () => {
    const events = collect(['event: token\ndata: {"delta":"你好"}\n\n']);
    expect(events).toEqual([{ event: 'token', data: '{"delta":"你好"}' }]);
  });

  it('defaults the event name to "message" when only data is present', () => {
    expect(collect(['data: hello\n\n'])).toEqual([{ event: 'message', data: 'hello' }]);
  });

  it('handles frames split at arbitrary chunk boundaries (mid-line, mid-JSON)', () => {
    const wire = 'event: token\ndata: {"delta":"跨块"}\n\nevent: done\ndata: {"finishReason":"stop"}\n\n';
    const events: SseEvent[] = [];
    const parser = createSseParser((event) => events.push(event));
    for (const char of wire) parser.feed(char);
    parser.flush();
    expect(events).toEqual([
      { event: 'token', data: '{"delta":"跨块"}' },
      { event: 'done', data: '{"finishReason":"stop"}' },
    ]);
  });

  it('supports CRLF line endings', () => {
    const events = collect(['event: tool_start\r\ndata: {"id":"c1"}\r\n\r\n']);
    expect(events).toEqual([{ event: 'tool_start', data: '{"id":"c1"}' }]);
  });

  it('joins multiple data lines with a newline', () => {
    const events = collect(['event: note\ndata: line one\ndata: line two\n\n']);
    expect(events).toEqual([{ event: 'note', data: 'line one\nline two' }]);
  });

  it('ignores comment lines and keeps id/retry metadata', () => {
    const events = collect([': keep-alive\n\nid: 42\nretry: 1500\nevent: ping\ndata: ok\n\n']);
    expect(events).toEqual([{ event: 'ping', data: 'ok', id: '42', retry: 1500 }]);
  });

  it('does not emit an event for a trailing blank line without fields', () => {
    expect(collect(['\n\n\n'])).toEqual([]);
  });

  it('flushes a final frame that is missing the trailing blank line', () => {
    const events = collect(['event: token\ndata: {"delta":"x"}']);
    expect(events).toEqual([{ event: 'token', data: '{"delta":"x"}' }]);
  });

  it('handles a data field without a space after the colon', () => {
    expect(collect(['data:{"a":1}\n\n'])).toEqual([{ event: 'message', data: '{"a":1}' }]);
  });

  it('ignores non-numeric retry values and resets cleanly', () => {
    const events: SseEvent[] = [];
    const parser = createSseParser((event) => events.push(event));
    parser.feed('retry: soon\nevent: a\ndata: 1\n\n');
    parser.reset();
    parser.feed('event: b\ndata: 2\n\n');
    parser.flush();
    expect(events).toEqual([
      { event: 'a', data: '1' },
      { event: 'b', data: '2' },
    ]);
  });
});

describe('readSseStream', () => {
  it('decodes multi-byte UTF-8 characters split across byte chunks', async () => {
    const wire = new TextEncoder().encode(
      'event: token\ndata: {"delta":"流式"}\n\nevent: done\ndata: {"finishReason":"stop"}\n\n',
    );
    // Split inside the multi-byte sequence for "流" to prove streaming decode works.
    const cut = wire.indexOf(0xe6) + 1;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(wire.slice(0, cut));
        controller.enqueue(wire.slice(cut));
        controller.close();
      },
    });
    const events: SseEvent[] = [];
    await readSseStream(stream, (event) => events.push(event));
    expect(events.map((event) => event.event)).toEqual(['token', 'done']);
    expect(JSON.parse(events[0]?.data ?? '{}')).toEqual({ delta: '流式' });
  });

  it('emits a final unterminated frame on flush', async () => {
    const source = createMockSseStream();
    source.push('event: token\ndata: {"delta":"tail"}');
    source.close();
    const events: SseEvent[] = [];
    await readSseStream(source.stream, (event) => events.push(event));
    expect(events).toEqual([{ event: 'token', data: '{"delta":"tail"}' }]);
  });

  it('rejects with an AbortError when the stream errors after abort', async () => {
    const source = createMockSseStream();
    const controller = new AbortController();
    const events: SseEvent[] = [];
    const reading = readSseStream(source.stream, (event) => events.push(event), controller.signal);
    controller.abort();
    source.fail(new DOMException('Aborted', 'AbortError'));
    await expect(reading).rejects.toMatchObject({ name: 'AbortError' });
    expect(events).toEqual([]);
  });
});

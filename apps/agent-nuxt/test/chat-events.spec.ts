import { describe, expect, it } from 'vitest';
import { parseChatStreamEvent } from '~/lib/chat-events';

describe('parseChatStreamEvent', () => {
  it('parses every known chat event', () => {
    expect(
      parseChatStreamEvent({
        event: 'run_start',
        data: JSON.stringify({ runId: 'run_1', conversationId: 'c1', provider: 'mock', model: 'forge-mock-1', seed: 7 }),
      }),
    ).toMatchObject({ type: 'run_start', data: { model: 'forge-mock-1' } });

    expect(
      parseChatStreamEvent({
        event: 'tool_start',
        data: JSON.stringify({ id: 'call_1', name: 'search_docs', arguments: { topK: 3 } }),
      }),
    ).toMatchObject({ type: 'tool_start', data: { name: 'search_docs' } });

    expect(
      parseChatStreamEvent({
        event: 'tool_end',
        data: JSON.stringify({ id: 'call_1', status: 'success', result: 'ok', durationMs: 12 }),
      }),
    ).toMatchObject({ type: 'tool_end', data: { status: 'success' } });

    expect(parseChatStreamEvent({ event: 'token', data: '{"delta":"你"}' })).toEqual({
      type: 'token',
      data: { delta: '你' },
    });

    expect(
      parseChatStreamEvent({
        event: 'done',
        data: JSON.stringify({ finishReason: 'stop', usage: { promptTokens: 1, completionTokens: 2 }, durationMs: 3 }),
      }),
    ).toMatchObject({ type: 'done', data: { finishReason: 'stop' } });

    expect(parseChatStreamEvent({ event: 'error', data: '{"message":"boom"}' })).toEqual({
      type: 'error',
      data: { message: 'boom' },
    });
  });

  it('returns null for unknown event names', () => {
    expect(parseChatStreamEvent({ event: 'message', data: '{"delta":"x"}' })).toBeNull();
    expect(parseChatStreamEvent({ event: 'ping', data: '{}' })).toBeNull();
  });

  it('returns null for malformed JSON or non-object payloads', () => {
    expect(parseChatStreamEvent({ event: 'token', data: '{not json' })).toBeNull();
    expect(parseChatStreamEvent({ event: 'token', data: '"just a string"' })).toBeNull();
    expect(parseChatStreamEvent({ event: 'token', data: '[1,2,3]' })).toBeNull();
  });

  it('rejects payloads with the wrong shape for their event type', () => {
    expect(parseChatStreamEvent({ event: 'token', data: '{"delta":42}' })).toBeNull();
    expect(parseChatStreamEvent({ event: 'tool_start', data: '{"id":"call_1","name":"x","arguments":"no"}' })).toBeNull();
    expect(parseChatStreamEvent({ event: 'tool_end', data: '{"id":"call_1","status":"weird","result":"x"}' })).toBeNull();
    expect(parseChatStreamEvent({ event: 'done', data: '{"finishReason":"length"}' })).toBeNull();
    expect(parseChatStreamEvent({ event: 'error', data: '{"message":123}' })).toBeNull();
  });
});

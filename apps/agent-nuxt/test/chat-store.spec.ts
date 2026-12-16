import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { watch } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { useChatStore } from '~/stores/chat';
import { CHAT_STORAGE_KEY } from '#shared/chat';
import { createMockSseStream, fakeStreamResponse, sseFrame, type MockSseStream } from './helpers/stream';

interface RequestBody {
  conversationId: string;
  seed?: number;
  messages: { role: string; content: string }[];
}

function runStart(seed: number, conversationId = 'conv-test'): string {
  return sseFrame('run_start', {
    runId: 'run_1',
    conversationId,
    provider: 'mock',
    model: 'forge-mock-1',
    seed,
  });
}

function doneFrame(completionTokens = 5): string {
  return sseFrame('done', {
    finishReason: 'stop',
    usage: { promptTokens: 10, completionTokens },
    durationMs: 123,
  });
}

function stubStream(source: MockSseStream) {
  const fetchMock = vi.fn().mockResolvedValue(fakeStreamResponse(source.stream));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function requestBody(fetchMock: ReturnType<typeof vi.fn>, callIndex = 0): RequestBody {
  const init = fetchMock.mock.calls[callIndex]?.[1] as RequestInit | undefined;
  return JSON.parse(String(init?.body)) as RequestBody;
}

beforeEach(() => {
  setActivePinia(createPinia());
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('chat store streaming', () => {
  it('streams tokens, tool calls and usage into a persisted conversation', async () => {
    const source = createMockSseStream();
    source.push(runStart(11));
    source.push(sseFrame('tool_start', { id: 'call_1', name: 'search_docs', arguments: { query: '工单', topK: 3 } }));
    source.push(sseFrame('tool_end', { id: 'call_1', status: 'success', result: '命中 3 篇文档', durationMs: 42 }));
    source.push(sseFrame('token', { delta: '你好' }));
    source.push(sseFrame('token', { delta: '，世界' }));
    source.push(doneFrame());
    source.close();
    const fetchMock = stubStream(source);

    const store = useChatStore();
    await store.sendMessage('  帮我设计一个工作流  ');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/chat/stream');
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    });

    const conversation = store.activeConversation;
    expect(conversation).not.toBeNull();
    const body = requestBody(fetchMock);
    expect(body.messages).toEqual([{ role: 'user', content: '帮我设计一个工作流' }]);
    expect(body.conversationId).toBe(conversation?.id);
    expect(body.seed).toBe(conversation?.seed);
    expect(conversation?.title).toBe('帮我设计一个工作流');
    expect(conversation?.messages).toHaveLength(2);

    const [user, assistant] = conversation?.messages ?? [];
    expect(user).toMatchObject({ role: 'user', content: '帮我设计一个工作流', status: 'done' });
    expect(assistant).toMatchObject({
      role: 'assistant',
      content: '你好，世界',
      status: 'done',
      model: 'forge-mock-1',
      seed: 11,
      usage: { promptTokens: 10, completionTokens: 5 },
      durationMs: 123,
    });
    expect(assistant?.toolCalls).toEqual([
      expect.objectContaining({
        id: 'call_1',
        name: 'search_docs',
        status: 'success',
        result: '命中 3 篇文档',
        durationMs: 42,
        arguments: { query: '工单', topK: 3 },
      }),
    ]);
    expect(store.isStreaming).toBe(false);
    expect(store.runStatus).toBe('idle');
    expect(store.runError).toBeNull();

    const persisted = JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) ?? '{}') as {
      version: number;
      activeId: string;
      conversations: { messages: { content: string }[] }[];
    };
    expect(persisted.version).toBe(1);
    expect(persisted.activeId).toBe(conversation?.id);
    expect(persisted.conversations[0]?.messages[1]?.content).toBe('你好，世界');
  });

  it('includes prior turns and skips failed assistant messages in follow-up requests', async () => {
    const first = createMockSseStream();
    first.push(runStart(21));
    first.push(sseFrame('token', { delta: '第一轮回答' }));
    first.push(doneFrame());
    first.close();
    stubStream(first);

    const store = useChatStore();
    await store.sendMessage('第一个问题');

    // A failed reply must not be sent back as history.
    const failed = createMockSseStream();
    failed.push(runStart(21));
    failed.push(sseFrame('error', { message: '上游超时' }));
    failed.close();
    stubStream(failed);
    await store.sendMessage('第二个问题');

    const second = createMockSseStream();
    second.push(runStart(21));
    second.push(sseFrame('token', { delta: '第三轮回答' }));
    second.push(doneFrame());
    second.close();
    const fetchMock = stubStream(second);
    await store.sendMessage('第三个问题');

    expect(requestBody(fetchMock).messages).toEqual([
      { role: 'user', content: '第一个问题' },
      { role: 'assistant', content: '第一轮回答' },
      { role: 'user', content: '第二个问题' },
      { role: 'user', content: '第三个问题' },
    ]);
    const conversation = store.activeConversation;
    expect(conversation?.messages).toHaveLength(6);
    expect(conversation?.messages[3]).toMatchObject({ role: 'assistant', status: 'error', error: '上游超时' });
  });

  it('regenerate replaces the last assistant reply, increments attempt and bumps the seed', async () => {
    const first = createMockSseStream();
    first.push(runStart(7));
    first.push(sseFrame('token', { delta: '第一次回答' }));
    first.push(doneFrame());
    first.close();
    stubStream(first);

    const store = useChatStore();
    await store.sendMessage('总结流式协议');
    const conversation = store.activeConversation;
    if (!conversation) throw new Error('conversation missing');
    const baseSeed = conversation.seed;

    const second = createMockSseStream();
    second.push(runStart((baseSeed + 1) >>> 0));
    second.push(sseFrame('token', { delta: '第二次回答' }));
    second.push(doneFrame());
    second.close();
    const fetchMock = stubStream(second);
    await store.regenerate();

    const body = requestBody(fetchMock);
    expect(body.seed).toBe((baseSeed + 1) >>> 0);
    expect(body.messages).toEqual([{ role: 'user', content: '总结流式协议' }]);
    expect(conversation.messages).toHaveLength(2);
    expect(conversation.messages[1]).toMatchObject({
      role: 'assistant',
      content: '第二次回答',
      status: 'done',
      attempt: 1,
      seed: (baseSeed + 1) >>> 0,
    });
  });

  it('regenerate is a no-op when there is no assistant reply yet', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const store = useChatStore();
    store.createConversation();
    await store.regenerate();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stop aborts an in-flight stream and flags running tool calls as interrupted', async () => {
    const source = createMockSseStream();
    source.push(runStart(3));
    source.push(sseFrame('tool_start', { id: 'call_1', name: 'search_docs', arguments: { query: 'x' } }));
    source.push(sseFrame('token', { delta: '部分输出' }));

    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      init?.signal?.addEventListener('abort', () => {
        source.fail(new DOMException('The operation was aborted.', 'AbortError'));
      });
      return Promise.resolve(fakeStreamResponse(source.stream));
    });
    vi.stubGlobal('fetch', fetchMock);

    const store = useChatStore();
    const pending = store.sendMessage('长任务');
    expect(store.isStreaming).toBe(true);

    await vi.waitFor(() => {
      expect(store.activeConversation?.messages.at(-1)?.content).toBe('部分输出');
    });

    store.stop();
    await pending;

    const assistant = store.activeConversation?.messages.at(-1);
    expect(assistant).toMatchObject({ role: 'assistant', status: 'stopped', content: '部分输出' });
    expect(typeof assistant?.durationMs).toBe('number');
    expect(assistant?.toolCalls[0]).toMatchObject({
      id: 'call_1',
      status: 'error',
      result: '已停止：工具调用被中断。',
    });
    expect(store.isStreaming).toBe(false);
    expect(store.runStatus).toBe('idle');
  });

  it('surfaces an HTTP error without leaving the store streaming', async () => {
    const source = createMockSseStream();
    source.close();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeStreamResponse(source.stream, 503)));

    const store = useChatStore();
    await store.sendMessage('你好');

    const assistant = store.activeConversation?.messages.at(-1);
    expect(assistant).toMatchObject({ status: 'error', error: '对话服务返回 HTTP 503' });
    expect(store.runError).toBe('对话服务返回 HTTP 503');
    expect(store.isStreaming).toBe(false);
  });

  it('marks the assistant as error when the server emits an error event', async () => {
    const source = createMockSseStream();
    source.push(runStart(9));
    source.push(sseFrame('error', { message: '模型暂时不可用' }));
    source.close();
    stubStream(source);

    const store = useChatStore();
    await store.sendMessage('你好');

    const assistant = store.activeConversation?.messages.at(-1);
    expect(assistant).toMatchObject({ status: 'error', error: '模型暂时不可用' });
    expect(store.runError).toBe('模型暂时不可用');
    expect(store.runStatus).toBe('idle');
  });

  it('handles a network failure from fetch as an error message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const store = useChatStore();
    await store.sendMessage('你好');

    const assistant = store.activeConversation?.messages.at(-1);
    expect(assistant).toMatchObject({ status: 'error', error: 'Failed to fetch' });
    expect(store.runError).toBe('Failed to fetch');
    expect(store.isStreaming).toBe(false);
  });

  it('treats a stream that closes without a done event as completed', async () => {
    const source = createMockSseStream();
    source.push(runStart(13));
    source.push(sseFrame('token', { delta: '没有 done 的结尾' }));
    source.close();
    stubStream(source);

    const store = useChatStore();
    await store.sendMessage('测试收尾');

    const assistant = store.activeConversation?.messages.at(-1);
    expect(assistant).toMatchObject({ status: 'done', content: '没有 done 的结尾' });
    expect(typeof assistant?.durationMs).toBe('number');
    expect(store.isStreaming).toBe(false);
  });

  it('ignores blank input and refuses concurrent sends while streaming', async () => {
    const source = createMockSseStream();
    source.push(runStart(5));
    source.push(sseFrame('token', { delta: '进行中' }));

    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      init?.signal?.addEventListener('abort', () => {
        source.fail(new DOMException('The operation was aborted.', 'AbortError'));
      });
      return Promise.resolve(fakeStreamResponse(source.stream));
    });
    vi.stubGlobal('fetch', fetchMock);

    const store = useChatStore();
    await store.sendMessage('   \n  ');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.conversations).toHaveLength(0);

    const pending = store.sendMessage('第一条');
    await vi.waitFor(() => {
      expect(store.activeConversation?.messages.at(-1)?.content).toBe('进行中');
    });
    await store.sendMessage('第二条（应被忽略）');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(store.activeConversation?.messages).toHaveLength(2);
    expect(store.activeConversation?.messages[0]?.content).toBe('第一条');

    store.stop();
    await pending;
    expect(store.isStreaming).toBe(false);
  });
});

describe('chat store reactivity', () => {
  it('mutates the reactive message proxy so watchers observe streaming → done on send and regenerate', async () => {
    const source = createMockSseStream();
    source.push(runStart(31));
    source.push(sseFrame('tool_start', { id: 'call_1', name: 'search_docs', arguments: { query: 'x' } }));
    source.push(sseFrame('tool_end', { id: 'call_1', status: 'success', result: 'ok', durationMs: 10 }));
    source.push(sseFrame('token', { delta: '第一轮' }));
    source.push(doneFrame(7));
    source.close();
    stubStream(source);

    const store = useChatStore();
    const statuses: string[] = [];
    const toolCounts: number[] = [];
    // Mirrors what a component computed property sees: reactive reads through
    // the store's public getters. Raw-object mutations would never fire these.
    watch(
      () => store.activeConversation?.messages.at(-1)?.status,
      (status) => {
        if (status) statuses.push(status);
      },
      { flush: 'sync' },
    );
    watch(
      () => store.activeConversation?.messages.at(-1)?.toolCalls.length ?? 0,
      (count) => toolCounts.push(count),
      { flush: 'sync' },
    );

    await store.sendMessage('你好');

    expect(statuses).toContain('streaming');
    expect(statuses.at(-1)).toBe('done');
    expect(toolCounts).toContain(1);
    expect(store.activeConversation?.messages.at(-1)?.content).toBe('第一轮');

    // Regenerating must also mutate the proxy pushed into the reactive array.
    statuses.length = 0;
    toolCounts.length = 0;
    const second = createMockSseStream();
    second.push(runStart(32));
    second.push(sseFrame('token', { delta: '第二轮' }));
    second.push(doneFrame(8));
    second.close();
    stubStream(second);

    await store.regenerate();

    expect(statuses).toEqual(['streaming', 'done']);
    expect(store.activeConversation?.messages.at(-1)).toMatchObject({
      content: '第二轮',
      status: 'done',
      attempt: 1,
    });
  });
});

describe('chat store conversations', () => {
  it('hydrates sanitized state, then supports create/select/delete', () => {
    localStorage.setItem(
      CHAT_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        activeId: 'conv_2',
        conversations: [
          {
            id: 'conv_1',
            title: '旧对话',
            createdAt: 1000,
            updatedAt: 2000,
            seed: 5,
            messages: [
              {
                id: 'm1',
                role: 'assistant',
                content: 'hi',
                createdAt: 1500,
                status: 'streaming',
                toolCalls: [{ id: 'call_1', name: 'search_docs', status: 'running' }],
              },
              { id: 'bad', role: 'system', content: 'x', createdAt: 1, status: 'done', toolCalls: [] },
            ],
          },
          { id: 'conv_2', title: '第二个', createdAt: 3000, updatedAt: 4000, seed: 6, messages: [] },
          { nope: true },
        ],
      }),
    );

    const store = useChatStore();
    store.hydrate();

    expect(store.conversations.map((conversation) => conversation.id)).toEqual(['conv_1', 'conv_2']);
    expect(store.activeId).toBe('conv_2');
    const restored = store.conversations[0];
    expect(restored?.messages).toHaveLength(1);
    expect(restored?.messages[0]).toMatchObject({ id: 'm1', status: 'stopped' });
    expect(restored?.messages[0]?.toolCalls[0]).toMatchObject({
      id: 'call_1',
      status: 'error',
      result: '页面刷新时该工具调用被中断。',
      arguments: {},
    });

    store.selectConversation('conv_1');
    expect(store.activeId).toBe('conv_1');
    store.selectConversation('missing');
    expect(store.activeId).toBe('conv_1');

    store.createConversation();
    expect(store.conversations).toHaveLength(3);
    const createdId = store.activeId;
    expect(createdId).toMatch(/^conv_/);

    // Deleting a non-active conversation keeps the active one selected.
    store.deleteConversation('conv_2');
    expect(store.activeId).toBe(createdId);
    expect(store.conversations.map((conversation) => conversation.id)).not.toContain('conv_2');

    store.deleteConversation(createdId ?? '');
    expect(store.activeId).toBe('conv_1');
    store.deleteConversation('conv_1');
    expect(store.conversations).toEqual([]);
    expect(store.activeId).toBeNull();
    store.deleteConversation('does-not-exist');
    expect(store.conversations).toEqual([]);
  });

  it('falls back to the first conversation when the persisted active id is stale', () => {
    localStorage.setItem(
      CHAT_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        activeId: 'gone',
        conversations: [{ id: 'conv_a', title: 'A', createdAt: 1, updatedAt: 2, seed: 1, messages: [] }],
      }),
    );
    const store = useChatStore();
    store.hydrate();
    expect(store.activeId).toBe('conv_a');
  });

  it('ignores malformed or empty persisted state', () => {
    localStorage.setItem(CHAT_STORAGE_KEY, '{not json');
    const store = useChatStore();
    expect(() => store.hydrate()).not.toThrow();
    expect(store.conversations).toEqual([]);
    expect(store.activeId).toBeNull();

    localStorage.removeItem(CHAT_STORAGE_KEY);
    store.hydrate();
    expect(store.conversations).toEqual([]);

    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify({ version: 1, conversations: 'nope', activeId: 1 }));
    store.hydrate();
    expect(store.conversations).toEqual([]);
  });
});

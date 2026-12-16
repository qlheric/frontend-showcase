import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import type {
  ChatMessage,
  ChatStreamRequest,
  ChatTurn,
  Conversation,
  MessageStatus,
  ToolCall,
} from '#shared/chat';
import { CHAT_STORAGE_KEY, DEFAULT_CONVERSATION_TITLE } from '#shared/chat';
import { parseChatStreamEvent, type ChatStreamEvent } from '~/lib/chat-events';
import { createId, deriveTitle } from '~/lib/id';
import { readSseStream } from '~/lib/sse';

export type ChatRunStatus = 'idle' | 'streaming';

interface PersistedChatState {
  version: 1;
  conversations: Conversation[];
  activeId: string | null;
}

const MAX_HISTORY_TURNS = 12;

function randomSeed(): number {
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

function isAbortError(error: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  return error instanceof Error && error.name === 'AbortError';
}

function normalizeMessageStatus(status: MessageStatus): MessageStatus {
  return status === 'streaming' ? 'stopped' : status;
}

function sanitizeLoadedConversation(raw: unknown): Conversation | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<Conversation>;
  if (typeof item.id !== 'string' || !Array.isArray(item.messages)) return null;
  const messages: ChatMessage[] = [];
  for (const rawMessage of item.messages) {
    if (!rawMessage || typeof rawMessage !== 'object') continue;
    const message = rawMessage as Partial<ChatMessage>;
    if (typeof message.id !== 'string' || (message.role !== 'user' && message.role !== 'assistant')) continue;
    if (typeof message.content !== 'string') continue;
    const toolCalls: ToolCall[] = Array.isArray(message.toolCalls)
      ? message.toolCalls
          .filter((call): call is ToolCall => Boolean(call) && typeof call.id === 'string' && typeof call.name === 'string')
          .map((call) => ({
            ...call,
            arguments: call.arguments ?? {},
            status: call.status === 'running' ? 'error' : call.status,
            result: call.status === 'running' ? '页面刷新时该工具调用被中断。' : call.result,
          }))
      : [];
    messages.push({
      id: message.id,
      role: message.role,
      content: message.content,
      createdAt: typeof message.createdAt === 'number' ? message.createdAt : Date.now(),
      status: normalizeMessageStatus(message.status ?? 'done'),
      toolCalls,
      error: message.error,
      usage: message.usage,
      durationMs: message.durationMs,
      model: message.model,
      seed: message.seed,
      attempt: message.attempt,
    });
  }
  return {
    id: item.id,
    title: typeof item.title === 'string' && item.title ? item.title : DEFAULT_CONVERSATION_TITLE,
    createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
    updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
    messages,
    seed: typeof item.seed === 'number' ? item.seed : randomSeed(),
  };
}

/**
 * Chat store: conversation list, the active streaming run and SSE state machine.
 * The transport is plain `fetch` + `readSseStream`, so tests can stub `fetch`.
 */
export const useChatStore = defineStore('chat', () => {
  const conversations = ref<Conversation[]>([]);
  const activeId = ref<string | null>(null);
  const runStatus = ref<ChatRunStatus>('idle');
  const runError = ref<string | null>(null);

  let controller: AbortController | null = null;

  const activeConversation = computed<Conversation | null>(
    () => conversations.value.find((conversation) => conversation.id === activeId.value) ?? null,
  );
  const isStreaming = computed(() => runStatus.value === 'streaming');

  function persist(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const state: PersistedChatState = {
        version: 1,
        conversations: conversations.value,
        activeId: activeId.value,
      };
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota / privacy-mode failures — the session still works in memory.
    }
  }

  function hydrate(): void {
    if (typeof localStorage === 'undefined') return;
    let parsed: unknown;
    try {
      const raw = localStorage.getItem(CHAT_STORAGE_KEY);
      if (!raw) return;
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    if (!parsed || typeof parsed !== 'object') return;
    const state = parsed as Partial<PersistedChatState>;
    if (!Array.isArray(state.conversations)) return;
    const loaded = state.conversations
      .map(sanitizeLoadedConversation)
      .filter((item): item is Conversation => item !== null);
    if (loaded.length === 0) return;
    conversations.value = loaded;
    const requested = typeof state.activeId === 'string' ? state.activeId : null;
    activeId.value =
      requested && loaded.some((conversation) => conversation.id === requested)
        ? requested
        : (loaded[0]?.id ?? null);
  }

  function createConversation(): Conversation {
    const now = Date.now();
    const conversation: Conversation = {
      id: createId('conv'),
      title: DEFAULT_CONVERSATION_TITLE,
      createdAt: now,
      updatedAt: now,
      messages: [],
      seed: randomSeed(),
    };
    conversations.value.unshift(conversation);
    activeId.value = conversation.id;
    runError.value = null;
    persist();
    // Return the reactive proxy stored in the array, never the raw object:
    // sendMessage()/runAssistant() mutate this record as stream events arrive,
    // and raw-object mutations bypass Vue reactivity, leaving cached computeds
    // (status badge, streaming flag, regenerate button) stale forever.
    return conversations.value[0] ?? conversation;
  }

  /**
   * Push a message and return the reactive proxy back from the array. Mutating
   * the raw object created by `createAssistantMessage` would not notify Vue,
   * so streamed tokens / tool updates / the final `done` status would only show
   * up incidentally when some unrelated reactive value forces a re-render.
   */
  function pushMessage(conversation: Conversation, message: ChatMessage): ChatMessage {
    conversation.messages.push(message);
    return conversation.messages[conversation.messages.length - 1] ?? message;
  }

  function selectConversation(id: string): void {
    if (!conversations.value.some((conversation) => conversation.id === id)) return;
    if (id === activeId.value) return;
    stop();
    activeId.value = id;
    runError.value = null;
    persist();
  }

  function deleteConversation(id: string): void {
    const wasActive = activeId.value === id;
    if (wasActive) stop();
    conversations.value = conversations.value.filter((conversation) => conversation.id !== id);
    if (wasActive) {
      activeId.value = conversations.value[0]?.id ?? null;
      runError.value = null;
    }
    persist();
  }

  function createAssistantMessage(seed: number, attempt: number): ChatMessage {
    return {
      id: createId('msg'),
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      status: 'streaming',
      toolCalls: [],
      seed,
      attempt,
    };
  }

  function collectHistory(conversation: Conversation, assistant: ChatMessage): ChatTurn[] {
    const turns: ChatTurn[] = [];
    for (const message of conversation.messages) {
      if (message.id === assistant.id) break;
      if (message.role === 'assistant') {
        if (message.status === 'error' || !message.content.trim()) continue;
      }
      turns.push({ role: message.role, content: message.content });
    }
    return turns.slice(-MAX_HISTORY_TURNS);
  }

  function applyEvent(assistant: ChatMessage, event: ChatStreamEvent): void {
    switch (event.type) {
      case 'run_start': {
        assistant.model = event.data.model;
        if (typeof event.data.seed === 'number') assistant.seed = event.data.seed;
        break;
      }
      case 'tool_start': {
        const exists = assistant.toolCalls.some((call) => call.id === event.data.id);
        if (!exists) {
          assistant.toolCalls.push({
            id: event.data.id,
            name: event.data.name,
            arguments: event.data.arguments,
            status: 'running',
            startedAt: Date.now(),
          });
        }
        break;
      }
      case 'tool_end': {
        const call = assistant.toolCalls.find((item) => item.id === event.data.id);
        if (call) {
          call.status = event.data.status;
          call.result = event.data.result;
          call.durationMs = event.data.durationMs;
        }
        break;
      }
      case 'token': {
        assistant.content += event.data.delta;
        break;
      }
      case 'done': {
        assistant.status = 'done';
        assistant.usage = event.data.usage;
        assistant.durationMs = event.data.durationMs;
        break;
      }
      case 'error': {
        assistant.status = 'error';
        assistant.error = event.data.message;
        runError.value = event.data.message;
        break;
      }
    }
  }

  async function runAssistant(conversation: Conversation, assistant: ChatMessage): Promise<void> {
    const abortController = new AbortController();
    controller = abortController;
    const { signal } = abortController;
    runStatus.value = 'streaming';
    runError.value = null;
    const startedAt = Date.now();
    const history = collectHistory(conversation, assistant);
    const request: ChatStreamRequest = {
      conversationId: conversation.id,
      messages: history,
      seed: assistant.seed,
    };

    try {
      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify(request),
        signal,
      });
      if (!response.ok || !response.body) {
        throw new Error(`对话服务返回 HTTP ${response.status}`);
      }
      await readSseStream(
        response.body,
        (frame) => {
          const event = parseChatStreamEvent(frame);
          if (event) applyEvent(assistant, event);
        },
        signal,
      );
      if (assistant.status === 'streaming') {
        assistant.status = 'done';
        assistant.durationMs = Date.now() - startedAt;
      }
    } catch (error) {
      if (isAbortError(error, signal)) {
        assistant.status = 'stopped';
        assistant.durationMs = Date.now() - startedAt;
        for (const call of assistant.toolCalls) {
          if (call.status === 'running') {
            call.status = 'error';
            call.result = '已停止：工具调用被中断。';
          }
        }
      } else {
        const message = error instanceof Error ? error.message : '发生未知错误';
        assistant.status = 'error';
        assistant.error = message;
        runError.value = message;
      }
    } finally {
      if (controller === abortController) controller = null;
      if (runStatus.value === 'streaming') runStatus.value = 'idle';
      conversation.updatedAt = Date.now();
      persist();
    }
  }

  async function sendMessage(raw: string): Promise<void> {
    const content = raw.trim();
    if (!content || isStreaming.value) return;
    const conversation = activeConversation.value ?? createConversation();
    const now = Date.now();
    pushMessage(conversation, {
      id: createId('msg'),
      role: 'user',
      content,
      createdAt: now,
      status: 'done',
      toolCalls: [],
    });
    if (conversation.title === DEFAULT_CONVERSATION_TITLE) {
      conversation.title = deriveTitle(content);
    }
    conversation.updatedAt = now;
    const assistant = pushMessage(conversation, createAssistantMessage(conversation.seed, 0));
    persist();
    await runAssistant(conversation, assistant);
  }

  async function regenerate(): Promise<void> {
    if (isStreaming.value) return;
    const conversation = activeConversation.value;
    if (!conversation) return;
    let index = -1;
    for (let i = conversation.messages.length - 1; i >= 0; i -= 1) {
      if (conversation.messages[i]?.role === 'assistant') {
        index = i;
        break;
      }
    }
    if (index < 0) return;
    const previous = conversation.messages[index];
    if (!previous) return;
    const hasUserMessage = conversation.messages.slice(0, index).some((message) => message.role === 'user');
    if (!hasUserMessage) return;
    conversation.messages.splice(index);
    const attempt = (previous.attempt ?? 0) + 1;
    const assistant = pushMessage(
      conversation,
      createAssistantMessage((conversation.seed + attempt) >>> 0, attempt),
    );
    conversation.updatedAt = Date.now();
    persist();
    await runAssistant(conversation, assistant);
  }

  function stop(): void {
    controller?.abort();
  }

  function clearError(): void {
    runError.value = null;
  }

  return {
    conversations,
    activeId,
    activeConversation,
    runStatus,
    runError,
    isStreaming,
    hydrate,
    persist,
    createConversation,
    selectConversation,
    deleteConversation,
    sendMessage,
    regenerate,
    stop,
    clearError,
  };
});

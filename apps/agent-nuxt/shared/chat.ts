/**
 * Shared chat domain types for the Vue app, the Nitro BFF and the unit tests.
 * Type-only + a few constants — no DOM or Node APIs.
 */

export type ChatRole = 'user' | 'assistant';

export interface ChatTurn {
  role: ChatRole;
  content: string;
}

export type ToolStatus = 'running' | 'success' | 'error';

export type MessageStatus = 'streaming' | 'done' | 'stopped' | 'error';

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  status: ToolStatus;
  result?: string;
  durationMs?: number;
  startedAt?: number;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
  status: MessageStatus;
  toolCalls: ToolCall[];
  error?: string;
  usage?: TokenUsage;
  durationMs?: number;
  model?: string;
  seed?: number;
  attempt?: number;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  seed: number;
}

export interface ChatStreamRequest {
  conversationId: string;
  messages: ChatTurn[];
  seed?: number;
}

export type LlmProviderKind = 'mock' | 'openai-compatible';

/** Response of `GET /api/chat/config` — safe to expose, never contains secrets. */
export interface ChatStreamMeta {
  provider: LlmProviderKind;
  model: string;
  deterministic: boolean;
  streaming: 'sse';
  tools: boolean;
}

/* ------------------------------------------------------------------ */
/* SSE payloads (JSON inside `data:` of each `text/event-stream` frame) */
/* ------------------------------------------------------------------ */

export interface RunStartPayload {
  runId: string;
  conversationId: string;
  provider: LlmProviderKind;
  model: string;
  seed: number;
}

export interface ToolStartPayload {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ToolEndPayload {
  id: string;
  status: 'success' | 'error';
  result: string;
  durationMs: number;
}

export interface TokenPayload {
  delta: string;
}

export interface DonePayload {
  finishReason: 'stop' | 'aborted';
  usage: TokenUsage;
  durationMs: number;
}

export interface ErrorPayload {
  message: string;
}

export type ChatStreamEventName =
  | 'run_start'
  | 'tool_start'
  | 'tool_end'
  | 'token'
  | 'done'
  | 'error';

export const CHAT_STREAM_EVENTS: readonly ChatStreamEventName[] = [
  'run_start',
  'tool_start',
  'tool_end',
  'token',
  'done',
  'error',
];

export interface MockPlanEvent {
  type: Exclude<ChatStreamEventName, 'error'>;
  data: RunStartPayload | ToolStartPayload | ToolEndPayload | TokenPayload | DonePayload;
  /** Simulated latency (ms) applied before the frame is written at speed 1. */
  delayMs: number;
}

export const DEFAULT_CONVERSATION_TITLE = '新对话';
export const CHAT_STORAGE_KEY = 'forge.chat.v1';
export const THEME_STORAGE_KEY = 'forge.theme';
export const MOCK_MODEL_ID = 'forge-mock-1';

/** Human-readable labels for mock tool names; unknown tools fall back to their raw name. */
export const TOOL_LABELS: Record<string, string> = {
  search_docs: '检索知识库',
  knowledge_search: '知识检索',
  read_file: '读取文件',
  inspect_schema: '检查数据结构',
  draft_workflow: '生成工作流草稿',
  run_tests: '运行测试',
  summarize_notes: '归纳笔记',
  analyze_metric: '分析指标',
};

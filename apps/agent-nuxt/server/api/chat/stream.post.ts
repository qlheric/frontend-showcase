import type {
  ChatStreamEventName,
  ChatStreamRequest,
  ChatTurn,
  DonePayload,
  RunStartPayload,
} from '#shared/chat';
import { MOCK_MODEL_ID } from '#shared/chat';
import { createMockPlan, hashString } from '../../utils/mock-llm';
import { formatSseEvent } from '../../utils/sse-frame';
import { streamOpenAiCompatible } from '../../utils/openai-compatible';

const MAX_TURNS = 16;
const MAX_CONTENT_LENGTH = 6000;

function sanitizeMessages(input: unknown): ChatTurn[] {
  if (!Array.isArray(input)) return [];
  const turns: ChatTurn[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as { role?: unknown; content?: unknown };
    if (item.role !== 'user' && item.role !== 'assistant') continue;
    if (typeof item.content !== 'string') continue;
    const content = item.content.slice(0, MAX_CONTENT_LENGTH);
    if (!content.trim()) continue;
    turns.push({ role: item.role, content });
  }
  return turns.slice(-MAX_TURNS);
}

function normalizeSeed(raw: unknown, fallbackContent: string): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.abs(Math.trunc(raw)) >>> 0;
  return hashString(fallbackContent || 'forge');
}

function sleep(ms: number): Promise<void> {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}

/**
 * POST /api/chat/stream — Server-Sent Events (`text/event-stream`).
 *
 * Request body: `{ conversationId, messages, seed? }`.
 * Frames: `run_start`, `tool_start`, `tool_end`, `token`, `done` or `error`.
 *
 * The default `mock` provider is deterministic, seeded and never touches the
 * network. Set `NUXT_LLM_PROVIDER=openai-compatible` (plus API base/model/key)
 * to forward the same SSE contract to a real OpenAI-compatible provider.
 */
export default defineEventHandler(async (event) => {
  let body: Partial<ChatStreamRequest> = {};
  try {
    body = ((await readBody(event)) ?? {}) as Partial<ChatStreamRequest>;
  } catch {
    body = {};
  }

  const messages = sanitizeMessages(body.messages);
  const lastTurn = messages[messages.length - 1];
  if (!lastTurn || lastTurn.role !== 'user') {
    throw createError({
      statusCode: 400,
      statusMessage: 'Bad Request',
      message: '消息列表不能为空，且最后一条必须是用户消息。',
    });
  }

  const config = useRuntimeConfig(event);
  const provider = config.llmProvider === 'openai-compatible' ? 'openai-compatible' : 'mock';
  const model = provider === 'mock' ? MOCK_MODEL_ID : config.llmModel || 'unconfigured';
  const seed = normalizeSeed(body.seed, lastTurn.content);
  const conversationId =
    typeof body.conversationId === 'string' && body.conversationId
      ? body.conversationId.slice(0, 64)
      : `conv_${seed.toString(36)}`;

  const res = event.node.res;
  setResponseHeaders(event, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();

  let aborted = false;
  res.on('close', () => {
    if (!res.writableEnded) aborted = true;
  });

  const write = (name: ChatStreamEventName, data: unknown): boolean => {
    if (aborted || res.writableEnded) return false;
    res.write(formatSseEvent(name, data));
    return true;
  };

  const startedAt = Date.now();

  try {
    if (provider === 'mock') {
      const plan = createMockPlan({ messages, seed, conversationId });
      const rawSpeed = Number(config.mockSpeed);
      const speed = Number.isFinite(rawSpeed) && rawSpeed >= 0 ? rawSpeed : 1;
      for (const item of plan) {
        if (aborted) break;
        const delay = Math.round(item.delayMs * speed);
        if (delay > 0) await sleep(delay);
        if (aborted) break;
        if (!write(item.type, item.data)) break;
      }
    } else {
      if (!config.llmApiBase || !config.llmModel) {
        throw new Error(
          '未配置真实 LLM 提供商：请设置 NUXT_LLM_API_BASE 与 NUXT_LLM_MODEL，或将 NUXT_LLM_PROVIDER 设为 mock。',
        );
      }
      const runStart: RunStartPayload = {
        runId: `run_${seed.toString(36)}`,
        conversationId,
        provider,
        model,
        seed,
      };
      write('run_start', runStart);

      let usage = { promptTokens: 0, completionTokens: 0 };
      let finishReason: 'stop' | 'aborted' = 'stop';
      let durationMs = 0;
      for await (const chunk of streamOpenAiCompatible({
        apiBase: config.llmApiBase,
        apiKey: config.llmApiKey || undefined,
        model: config.llmModel,
        messages,
      })) {
        if (aborted) {
          finishReason = 'aborted';
          break;
        }
        if (chunk.type === 'token') {
          write('token', { delta: chunk.delta });
        } else {
          usage = chunk.usage;
          finishReason = chunk.finishReason;
          durationMs = Date.now() - startedAt;
        }
      }
      if (!aborted) {
        const done: DonePayload = { finishReason, usage, durationMs };
        write('done', done);
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : '未知的流式错误';
    write('error', { message });
  }

  if (!res.writableEnded) res.end();
});

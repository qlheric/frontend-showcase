/**
 * Optional real-provider adapter for the BFF (`NUXT_LLM_PROVIDER=openai-compatible`).
 *
 * It speaks the OpenAI-compatible `POST {base}/chat/completions` streaming protocol
 * with plain `fetch` — no SDK, no bundled key. It is only imported when the handler
 * actually needs it, so the default mock path never touches the network.
 */
import type { ChatTurn, TokenUsage } from '#shared/chat';

export interface OpenAiCompatibleOptions {
  apiBase: string;
  apiKey?: string;
  model: string;
  messages: ChatTurn[];
  signal?: AbortSignal;
}

export type OpenAiCompatibleChunk =
  | { type: 'token'; delta: string }
  | { type: 'done'; finishReason: 'stop' | 'aborted'; usage: TokenUsage };

interface UpstreamChunk {
  choices?: {
    delta?: { content?: string | null };
    finish_reason?: string | null;
  }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
  };
}

export async function* streamOpenAiCompatible(
  options: OpenAiCompatibleOptions,
): AsyncGenerator<OpenAiCompatibleChunk> {
  const base = options.apiBase.replace(/\/+$/, '');
  const response = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(options.apiKey ? { Authorization: `Bearer ${options.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: options.model,
      stream: true,
      stream_options: { include_usage: true },
      messages: options.messages,
    }),
    signal: options.signal,
  });

  if (!response.ok || !response.body) {
    throw new Error(`上游模型服务返回 HTTP ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let usage: TokenUsage = { promptTokens: 0, completionTokens: 0 };
  let aborted = false;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline = buffer.indexOf('\n');
      while (newline !== -1) {
        const line = buffer.slice(0, newline).replace(/\r$/, '');
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf('\n');
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload) as UpstreamChunk;
          const delta = parsed.choices?.[0]?.delta?.content;
          if (delta) yield { type: 'token', delta };
          if (parsed.usage) {
            usage = {
              promptTokens: parsed.usage.prompt_tokens ?? usage.promptTokens,
              completionTokens: parsed.usage.completion_tokens ?? usage.completionTokens,
            };
          }
        } catch {
          // Ignore keep-alive comments or malformed chunks from upstream.
        }
      }
    }
  } catch (error) {
    if (options.signal?.aborted) aborted = true;
    else throw error;
  } finally {
    reader.releaseLock();
  }

  yield { type: 'done', finishReason: aborted ? 'aborted' : 'stop', usage };
}

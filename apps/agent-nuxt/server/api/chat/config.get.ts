import type { ChatStreamMeta } from '#shared/chat';
import { MOCK_MODEL_ID } from '#shared/chat';

/** GET /api/chat/config — public, secret-free description of the active provider. */
export default defineEventHandler((event): ChatStreamMeta => {
  const config = useRuntimeConfig(event);
  if (config.llmProvider === 'openai-compatible') {
    return {
      provider: 'openai-compatible',
      model: config.llmModel || '未配置模型',
      deterministic: false,
      streaming: 'sse',
      tools: false,
    };
  }
  return {
    provider: 'mock',
    model: MOCK_MODEL_ID,
    deterministic: true,
    streaming: 'sse',
    tools: true,
  };
});

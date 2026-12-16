import { describe, expect, it } from 'vitest';
import type { ChatTurn, DonePayload, RunStartPayload, TokenPayload, ToolStartPayload } from '#shared/chat';
import { MOCK_MODEL_ID } from '#shared/chat';
import {
  answerFromPlan,
  chunkText,
  createMockPlan,
  detectScenario,
  estimateTokens,
  hashString,
  mulberry32,
} from '../server/utils/mock-llm';
import { formatSseEvent } from '../server/utils/sse-frame';

function userTurn(content: string): ChatTurn[] {
  return [{ role: 'user', content }];
}

describe('mock-llm primitives', () => {
  it('hashString is stable and returns unsigned 32-bit values', () => {
    expect(hashString('forge')).toBe(hashString('forge'));
    expect(hashString('forge')).not.toBe(hashString('forge!'));
    const value = hashString('任何字符串');
    expect(Number.isInteger(value)).toBe(true);
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThanOrEqual(0xffffffff);
  });

  it('mulberry32 is deterministic for a seed', () => {
    const a = mulberry32(1234);
    const b = mulberry32(1234);
    const sequenceA = [a(), a(), a()];
    const sequenceB = [b(), b(), b()];
    expect(sequenceA).toEqual(sequenceB);
    for (const value of sequenceA) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('chunkText never loses characters and never splits a surrogate pair', () => {
    const text = '## 标题\n\n含 emoji 🚀 和 English words 的混合内容。';
    const chunks = chunkText(text, mulberry32(7));
    expect(chunks.join('')).toBe(text);
    for (const chunk of chunks) {
      expect(chunk.length).toBeGreaterThan(0);
      const first = chunk.charCodeAt(0);
      expect(first >= 0xdc00 && first <= 0xdfff).toBe(false);
    }
  });

  it('estimateTokens grows with content length', () => {
    expect(estimateTokens('')).toBe(0);
    expect(estimateTokens('你好世界')).toBeGreaterThan(0);
    expect(estimateTokens('a longer english sentence with many words')).toBeGreaterThan(
      estimateTokens('short'),
    );
  });

  it('detectScenario routes prompts by intent keywords', () => {
    expect(detectScenario('帮我设计一个工单分流工作流')).toBe('workflow');
    expect(detectScenario('审查这段 TypeScript 代码的 SSE 解析')).toBe('code');
    expect(detectScenario('总结一下流式对话的协议设计要点')).toBe('research');
    expect(detectScenario('你好')).toBe('general');
  });
});

describe('createMockPlan', () => {
  it('is deterministic for the same messages and seed', () => {
    const input = { messages: userTurn('设计一个工单分流工作流'), seed: 4821, conversationId: 'c1' };
    expect(createMockPlan(input)).toEqual(createMockPlan(input));
  });

  it('produces a different plan for a different seed', () => {
    const message = userTurn('设计一个工单分流工作流');
    const a = createMockPlan({ messages: message, seed: 1 });
    const b = createMockPlan({ messages: message, seed: 2 });
    expect(answerFromPlan(a)).not.toBe(answerFromPlan(b));
  });

  it('starts with run_start, ends with done and streams tokens in between', () => {
    const plan = createMockPlan({ messages: userTurn('总结流式对话协议'), seed: 7, conversationId: 'conv-7' });
    expect(plan[0]?.type).toBe('run_start');
    expect(plan[plan.length - 1]?.type).toBe('done');

    const runStart = plan[0]?.data as RunStartPayload;
    expect(runStart.model).toBe(MOCK_MODEL_ID);
    expect(runStart.provider).toBe('mock');
    expect(runStart.seed).toBe(7);
    expect(runStart.conversationId).toBe('conv-7');

    const done = plan[plan.length - 1]?.data as DonePayload;
    expect(done.finishReason).toBe('stop');
    expect(done.usage.completionTokens).toBeGreaterThan(0);
    expect(done.durationMs).toBeGreaterThan(0);

    const tokens = plan.filter((event) => event.type === 'token');
    expect(tokens.length).toBeGreaterThan(5);
    expect(answerFromPlan(plan).length).toBeGreaterThan(100);
  });

  it('pairs every tool_start with a tool_end carrying status, result and duration', () => {
    for (const prompt of ['设计工作流', '审查代码', '总结资料', '普通问题']) {
      const plan = createMockPlan({ messages: userTurn(prompt), seed: 99 });
      const starts = plan.filter((event) => event.type === 'tool_start');
      const ends = plan.filter((event) => event.type === 'tool_end');
      expect(starts.length).toBeGreaterThan(0);
      expect(ends.length).toBe(starts.length);

      starts.forEach((startEvent, index) => {
        const start = startEvent.data as ToolStartPayload;
        const end = ends[index]?.data as { id: string; status: string; result: string; durationMs: number };
        expect(end.id).toBe(start.id);
        expect(end.status).toBe('success');
        expect(end.result.length).toBeGreaterThan(0);
        expect(end.durationMs).toBeGreaterThan(0);
        expect(typeof start.arguments).toBe('object');
      });

      // tool_start always precedes its tool_end
      const firstEndIndex = plan.findIndex((event) => event.type === 'tool_end');
      const firstStartIndex = plan.findIndex((event) => event.type === 'tool_start');
      expect(firstStartIndex).toBeLessThan(firstEndIndex);
    }
  });

  it('derives a stable seed from the prompt when none is provided', () => {
    const messages = userTurn('审查 SSE 解析代码');
    const plan = createMockPlan({ messages });
    const runStart = plan[0]?.data as RunStartPayload;
    expect(runStart.seed).toBe(hashString('审查 SSE 解析代码'));

    const withSeed = createMockPlan({ messages, seed: hashString('审查 SSE 解析代码') });
    expect(withSeed).toEqual(plan);
  });

  it('marks workflow answers with headings, code fences and tables for the markdown renderer', () => {
    const answer = answerFromPlan(createMockPlan({ messages: userTurn('帮我设计一个工作流'), seed: 12 }));
    expect(answer).toContain('## 推荐结构');
    expect(answer).toContain('```typescript');
    expect(answer).toContain('| 节点 | 输入 | 输出 |');
  });

  it('handles an empty message list without throwing', () => {
    const plan = createMockPlan({ messages: [], seed: 5 });
    expect(plan[0]?.type).toBe('run_start');
    expect(plan.some((event) => event.type === 'token')).toBe(true);
  });

  it('token chunks reassemble into the full answer', () => {
    const plan = createMockPlan({ messages: userTurn('总结流式对话协议'), seed: 3 });
    const tokens = plan.filter((event) => event.type === 'token').map((event) => (event.data as TokenPayload).delta);
    expect(tokens.join('')).toBe(answerFromPlan(plan));
  });
});

describe('formatSseEvent', () => {
  it('writes a single-line data field followed by a blank line', () => {
    const frame = formatSseEvent('token', { delta: 'line1\nline2' });
    expect(frame).toBe('event: token\ndata: {"delta":"line1\\nline2"}\n\n');
    expect(frame.endsWith('\n\n')).toBe(true);
    expect(frame.split('\n\n')).toHaveLength(2);
  });
});

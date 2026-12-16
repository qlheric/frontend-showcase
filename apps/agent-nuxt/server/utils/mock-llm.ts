/**
 * Deterministic, seeded mock LLM used by the Nitro BFF.
 *
 * No network access, no API keys: the same (messages, seed) pair always produces
 * the exact same ordered plan of `run_start → tool_start/tool_end → token* → done`
 * events. Pure TypeScript — safe to import from unit tests without Nitro globals.
 */
import type {
  ChatTurn,
  MockPlanEvent,
  ToolEndPayload,
  ToolStartPayload,
  TokenPayload,
  RunStartPayload,
  DonePayload,
} from '#shared/chat';
import { MOCK_MODEL_ID } from '#shared/chat';

export const TOKEN_DELAY_MS = 10;

export type MockScenario = 'workflow' | 'code' | 'research' | 'general';

export interface MockPlanInput {
  messages: ChatTurn[];
  seed?: number;
  conversationId?: string;
}

interface MockToolSpec {
  name: string;
  arguments: Record<string, unknown>;
  result: string;
}

interface MockAnswer {
  tools: MockToolSpec[];
  answer: string;
}

/** FNV-1a 32-bit hash — stable across platforms. */
export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Small deterministic PRNG (Mulberry32). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rough token estimate: CJK characters count ~1 token each, latin ~1 per 4 chars. */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  let cjk = 0;
  for (const char of text) {
    if (/[\u3000-\u9fff\uf900-\ufaff]/.test(char)) cjk += 1;
  }
  const rest = text.length - cjk;
  return Math.max(1, Math.round(cjk + rest / 3.6));
}

/** Split markdown into stream-friendly deltas (2–5 code units, never mid-surrogate). */
export function chunkText(text: string, rng: () => number): string[] {
  const chunks: string[] = [];
  let index = 0;
  while (index < text.length) {
    const size = 2 + Math.floor(rng() * 4);
    let end = Math.min(text.length, index + size);
    const lastCode = text.charCodeAt(end - 1);
    if (lastCode >= 0xd800 && lastCode <= 0xdbff && end < text.length) end += 1;
    chunks.push(text.slice(index, end));
    index = end;
  }
  return chunks;
}

export function detectScenario(prompt: string): MockScenario {
  const text = prompt.toLowerCase();
  if (/工作流|画布|节点|连线|编排|流程|workflow|graph/.test(text)) return 'workflow';
  if (/代码|函数|脚本|审查|重构|报错|bug|typescript|sse|vitest|测试|code|实现/.test(text)) return 'code';
  if (/调研|检索|总结|对比|资料|研究|竞品|梳理|分析|research/.test(text)) return 'research';
  return 'general';
}

function excerptOf(prompt: string, max = 24): string {
  const flat = prompt.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

function buildWorkflow(prompt: string, variant: number, seed: number): MockAnswer {
  const excerpt = excerptOf(prompt);
  const openers = [
    `围绕「${excerpt}」，建议把流程拆成 **检索 → 草稿 → 校验 → 输出** 四段，并用条件节点做质量门禁。`,
    `我把「${excerpt}」理解成一条带置信度门禁的流水线：先召回依据，再生成草稿，最后按阈值分流。`,
    `针对「${excerpt}」，下面是一份可以直接画进工作流画布的节点编排方案。`,
  ];
  const tools: MockToolSpec[] = [
    {
      name: 'search_docs',
      arguments: { query: `${excerpt} 工作流 节点 编排`, topK: 3 },
      result: '命中 3 篇文档：《画布节点模型》《条件分支语义》《运行轨迹记录》',
    },
    {
      name: 'inspect_schema',
      arguments: { entity: 'workflow_graph' },
      result: '节点 6 类：trigger / retrieve / llm / tool / condition / output；条件节点出边支持 true | false 分支',
    },
    {
      name: 'draft_workflow',
      arguments: { name: '工单分流助手', nodes: 7 },
      result: '已生成草稿：触发 → 检索 → LLM 草稿 → 条件校验 →（通过）输出 /（复核）工具调用 → 输出',
    },
  ];
  const answer = [
    '## 推荐结构',
    '',
    openers[variant] ?? openers[0],
    '',
    '1. **触发器**：接收工单原文与渠道标识。',
    '2. **知识检索**：召回相似历史工单，作为上下文注入下一节点。',
    '3. **LLM 生成**：产出回复草稿，并给出一个 `0–1` 的置信度。',
    '4. **条件校验**：置信度达到阈值走「通过」分支，否则进入人工复核工具。',
    '5. **输出**：把最终结果汇总成 Markdown 或 JSON。',
    '',
    '```typescript',
    'type Branch = "pass" | "review";',
    '',
    'export function route(confidence: number, threshold = 0.8): Branch {',
    '  return confidence >= threshold ? "pass" : "review";',
    '}',
    '```',
    '',
    '| 节点 | 输入 | 输出 |',
    '| --- | --- | --- |',
    '| 知识检索 | 工单摘要 | Top-3 片段 |',
    '| LLM 生成 | 片段 + 原文 | 草稿 + 置信度 |',
    '| 条件校验 | 置信度 | `pass` / `review` |',
    '',
    '> 在画布里把条件节点的两条出边分别接到「发送回复」与「复核工具」即可复现这条分支。',
    `> 本次回答由确定性 Mock LLM 生成（seed \`${seed}\`），刷新或重新生成前结果完全可复现。`,
  ].join('\n');
  return { tools, answer };
}

function buildCode(prompt: string, variant: number, seed: number): MockAnswer {
  const excerpt = excerptOf(prompt);
  const openers = [
    `针对「${excerpt}」，我把问题定位在 **流式解析的边界处理**：分块可能落在任意字节位置，必须按行缓冲。`,
    `看了一下「${excerpt}」相关的实现，最值得先补的是三处：**缓冲、错误处理、中止信号**。`,
    `关于「${excerpt}」，下面是一份可以直接落地的 SSE 解析修复方案。`,
  ];
  const tools: MockToolSpec[] = [
    {
      name: 'read_file',
      arguments: { path: 'app/lib/sse.ts', lines: '1-140' },
      result: '已读取 140 行；发现 3 处边界情况：CRLF 换行、跨 chunk 的事件分隔、流尾残留数据',
    },
    {
      name: 'run_tests',
      arguments: { command: 'pnpm vitest run test/sse.spec.ts' },
      result: '9 passed · 0 failed · 0.84s',
    },
  ];
  const answer = [
    '## 排查结论',
    '',
    openers[variant] ?? openers[0],
    '',
    '- **按行缓冲**：`feed()` 只处理完整的 `\\n` 行，把最后一段不完整的内容留在缓冲区。',
    '- **CRLF 兼容**：剥离行尾的 `\\r`，避免 `data:` 的 payload 末尾带多余字符导致 `JSON.parse` 失败。',
    '- **流尾 flush**：连接关闭时处理缓冲区里的最后一行，并派发尚未结束的事件。',
    '',
    '```typescript',
    'function feed(chunk: string) {',
    '  buffer += chunk;',
    '  let newline = buffer.indexOf("\\n");',
    '  while (newline !== -1) {',
    '    const line = buffer.slice(0, newline).replace(/\\r$/, "");',
    '    buffer = buffer.slice(newline + 1);',
    '    handleLine(line);',
    '    newline = buffer.indexOf("\\n");',
    '  }',
    '}',
    '```',
    '',
    '修复后 `test/sse.spec.ts` 的 9 项用例全部通过，其中 3 项专门覆盖跨 chunk 的边界。',
    '',
    `> seed \`${seed}\` · 这段回复只引用本地工具结果，不会访问外部网络。`,
  ].join('\n');
  return { tools, answer };
}

function buildResearch(prompt: string, variant: number, seed: number): MockAnswer {
  const excerpt = excerptOf(prompt);
  const openers = [
    `我把「${excerpt}」拆成了三个可验证的问题，并按资料可信度做了排序。`,
    `关于「${excerpt}」，现有资料指向同一个结论：流式体验的关键在协议设计，而不是模型本身。`,
    `先给结论：针对「${excerpt}」，建议优先采用事件化协议，再考虑 UI 层的细节。`,
  ];
  const tools: MockToolSpec[] = [
    {
      name: 'knowledge_search',
      arguments: { query: excerpt, topK: 4 },
      result: '命中 4 条资料：2 条官方规范、1 条基准测试、1 条社区实践',
    },
    {
      name: 'summarize_notes',
      arguments: { style: 'bullets', maxPoints: 4 },
      result: '已归纳为 4 个要点与 1 个风险项',
    },
  ];
  const answer = [
    '## 要点速览',
    '',
    openers[variant] ?? openers[0],
    '',
    '1. **事件化优先**：把一次运行拆成 `run_start / tool_start / tool_end / token / done` 这几种事件，前端状态机更简单。',
    '2. **协议与模型解耦**：同一套 SSE 协议既能接本地 Mock，也能接真实的大模型网关。',
    '3. **可复现性**：固定 `seed` 后，演示、截图与自动化测试拿到的结果完全一致。',
    '4. **可观测性**：工具调用保留参数、耗时与结果，出问题时能定位到具体步骤。',
    '',
    '| 维度 | 纯文本流 | 事件化 SSE |',
    '| --- | --- | --- |',
    '| 前端状态 | 难以区分阶段 | 阶段清晰 |',
    '| 工具调用 | 不可见 | 可展开查看 |',
    '| 中止与重试 | 容易丢上下文 | 协议层可表达 |',
    '',
    '**风险项**：真实提供商通常不返回工具事件，接入时需要在网关层补齐或降级展示。',
    '',
    `> seed \`${seed}\` · 以上为启发式 Mock 调研结果，不构成外部事实引用。`,
  ].join('\n');
  return { tools, answer };
}

function buildGeneral(prompt: string, variant: number, seed: number): MockAnswer {
  const excerpt = excerptOf(prompt);
  const openers = [
    `关于「${excerpt}」，我先检索了内部文档，再给出可执行的建议。`,
    `「${excerpt}」可以分三步落地，下面按优先级排列。`,
    `我按「目标 → 方案 → 验证」的顺序整理了「${excerpt}」的回答。`,
  ];
  const tools: MockToolSpec[] = [
    {
      name: 'search_docs',
      arguments: { query: excerpt, topK: 3 },
      result: '命中 3 篇内部文档，相关度 0.82 / 0.74 / 0.61',
    },
  ];
  const answer = [
    '## 简要回答',
    '',
    openers[variant] ?? openers[0],
    '',
    '### 建议步骤',
    '',
    '- 先明确输入与期望输出，避免一次塞入过多约束。',
    '- 把可验证的部分交给工具调用，让模型只负责归纳与表达。',
    '- 用固定 `seed` 做回归验证，保证演示与测试一致。',
    '',
    '```json',
    '{',
    '  "provider": "mock",',
    '  "model": "forge-mock-1",',
    '  "stream": true,',
    '  "tools": ["search_docs"]',
    '}',
    '```',
    '',
    `> seed \`${seed}\` · 想换一个回答，可以点击「重新生成」或修改提示词。`,
  ].join('\n');
  return { tools, answer };
}

function buildScenario(scenario: MockScenario, prompt: string, variant: number, seed: number): MockAnswer {
  switch (scenario) {
    case 'workflow':
      return buildWorkflow(prompt, variant, seed);
    case 'code':
      return buildCode(prompt, variant, seed);
    case 'research':
      return buildResearch(prompt, variant, seed);
    default:
      return buildGeneral(prompt, variant, seed);
  }
}

export function createMockPlan(input: MockPlanInput): MockPlanEvent[] {
  const lastUser = [...input.messages].reverse().find((message) => message.role === 'user')?.content ?? '';
  const seed = (input.seed ?? hashString(lastUser || 'forge')) >>> 0;
  const conversationId = input.conversationId ?? `conv_${seed.toString(36)}`;
  const rng = mulberry32(seed);
  const scenario = detectScenario(lastUser);
  const variant = Math.floor(rng() * 3);
  const { tools, answer } = buildScenario(scenario, lastUser, variant, seed);

  const events: MockPlanEvent[] = [];
  const startedDelay = 160 + Math.floor(rng() * 160);
  const runStart: RunStartPayload = {
    runId: `run_${seed.toString(36)}`,
    conversationId,
    provider: 'mock',
    model: MOCK_MODEL_ID,
    seed,
  };
  events.push({ type: 'run_start', data: runStart, delayMs: startedDelay });
  let total = startedDelay;

  tools.forEach((tool, index) => {
    const id = `call_${seed.toString(36)}_${index + 1}`;
    const think = 150 + Math.floor(rng() * 140);
    const duration = 220 + Math.floor(rng() * 200);
    const start: ToolStartPayload = { id, name: tool.name, arguments: tool.arguments };
    const end: ToolEndPayload = { id, status: 'success', result: tool.result, durationMs: duration };
    events.push({ type: 'tool_start', data: start, delayMs: think });
    events.push({ type: 'tool_end', data: end, delayMs: duration });
    total += think + duration;
  });

  for (const delta of chunkText(answer, rng)) {
    const token: TokenPayload = { delta };
    events.push({ type: 'token', data: token, delayMs: TOKEN_DELAY_MS });
    total += TOKEN_DELAY_MS;
  }

  const done: DonePayload = {
    finishReason: 'stop',
    usage: {
      promptTokens: estimateTokens(input.messages.map((message) => message.content).join('\n')),
      completionTokens: estimateTokens(answer),
    },
    durationMs: total,
  };
  events.push({ type: 'done', data: done, delayMs: 0 });
  return events;
}

/** Convenience helper for tests and tooling: the full answer text of a plan. */
export function answerFromPlan(events: readonly MockPlanEvent[]): string {
  return events
    .filter((event): event is MockPlanEvent & { type: 'token'; data: TokenPayload } => event.type === 'token')
    .map((event) => event.data.delta)
    .join('');
}

/**
 * Workflow graph domain logic — pure functions, no Vue / Vue Flow runtime imports
 * (types only), so the graph rules are unit-testable in isolation.
 */
import type { Edge, Node, XYPosition } from '@xyflow/vue';

export type NodeKind = 'trigger' | 'retrieve' | 'llm' | 'tool' | 'condition' | 'output';

export type NodeRunStatus = 'idle' | 'running' | 'success' | 'error' | 'skipped';

export type RunStepState = 'pending' | 'running' | 'success' | 'skipped' | 'error';

export type RunState = 'idle' | 'running' | 'done' | 'cancelled' | 'error';

export interface WorkflowNodeConfig {
  inputLabel?: string;
  query?: string;
  topK?: number;
  model?: string;
  prompt?: string;
  tool?: string;
  args?: string;
  threshold?: number;
  format?: string;
}

export type WorkflowNodeData = {
  kind: NodeKind;
  label: string;
  description?: string;
  config: WorkflowNodeConfig;
  status: NodeRunStatus;
};

export type WorkflowNode = Node<WorkflowNodeData, 'agent'>;
export type WorkflowEdge = Edge;

export interface WorkflowGraph {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export interface NodeKindMeta {
  kind: NodeKind;
  label: string;
  hint: string;
  defaultLabel: string;
  defaultConfig: WorkflowNodeConfig;
}

export const NODE_KINDS: readonly NodeKind[] = [
  'trigger',
  'retrieve',
  'llm',
  'tool',
  'condition',
  'output',
];

export const NODE_KIND_META: Record<NodeKind, NodeKindMeta> = {
  trigger: {
    kind: 'trigger',
    label: '触发器',
    hint: '流程入口，接收外部输入',
    defaultLabel: '接收输入',
    defaultConfig: { inputLabel: '用户输入' },
  },
  retrieve: {
    kind: 'retrieve',
    label: '知识检索',
    hint: '从知识库召回相关片段',
    defaultLabel: '检索知识库',
    defaultConfig: { query: '工单 分流 规则', topK: 3 },
  },
  llm: {
    kind: 'llm',
    label: 'LLM 生成',
    hint: '生成草稿并评估置信度',
    defaultLabel: '生成回复',
    defaultConfig: { model: 'forge-mock-1', prompt: '基于检索片段生成回复草稿，并评估置信度。' },
  },
  tool: {
    kind: 'tool',
    label: '工具调用',
    hint: '调用外部工具或脚本',
    defaultLabel: '调用工具',
    defaultConfig: { tool: 'search_docs', args: '{"topK": 3}' },
  },
  condition: {
    kind: 'condition',
    label: '条件校验',
    hint: '按置信度阈值分流',
    defaultLabel: '质量校验',
    defaultConfig: { threshold: 0.8 },
  },
  output: {
    kind: 'output',
    label: '输出',
    hint: '汇总并输出最终结果',
    defaultLabel: '输出结果',
    defaultConfig: { format: 'markdown' },
  },
};

export const TOOL_OPTIONS = ['search_docs', 'read_file', 'run_sql', 'send_webhook'];
export const MODEL_OPTIONS = ['forge-mock-1', 'forge-mock-1-mini', 'forge-mock-reasoner'];
export const OUTPUT_FORMAT_OPTIONS = ['markdown', 'json', 'plain'];

export function hashNumber(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Deterministic "LLM confidence" in [0.60, 0.99] derived from node id + label. */
export function computeNodeConfidence(node: Pick<WorkflowNode, 'id' | 'data'>): number {
  const value = 0.6 + (hashNumber(`${node.id}|${node.data.label}`) % 40) / 100;
  return Math.round(value * 100) / 100;
}

export function createWorkflowNode(
  kind: NodeKind,
  position: XYPosition,
  existingIds: Iterable<string> = [],
  overrides: Partial<WorkflowNodeData> = {},
): WorkflowNode {
  const used = new Set(existingIds);
  let index = 1;
  while (used.has(`${kind}-${index}`)) index += 1;
  const id = `${kind}-${index}`;
  const meta = NODE_KIND_META[kind];
  return {
    id,
    type: 'agent',
    position: { x: Math.round(position.x), y: Math.round(position.y) },
    data: {
      kind,
      label: overrides.label ?? meta.defaultLabel,
      description: overrides.description,
      config: { ...meta.defaultConfig, ...overrides.config },
      status: 'idle',
    },
  };
}

function edge(
  id: string,
  source: string,
  target: string,
  sourceHandle?: string | null,
): WorkflowEdge {
  return {
    id,
    source,
    target,
    sourceHandle: sourceHandle ?? undefined,
    type: 'smoothstep',
  };
}

/** The demo graph shipped with the canvas: trigger → retrieve → LLM → condition → output / review. */
export function createDefaultGraph(): WorkflowGraph {
  return {
    nodes: [
      {
        id: 'trigger-1',
        type: 'agent',
        position: { x: 40, y: 200 },
        data: {
          kind: 'trigger',
          label: '接收工单',
          description: '接收工单原文与渠道标识',
          config: { inputLabel: '工单原文' },
          status: 'idle',
        },
      },
      {
        id: 'retrieve-1',
        type: 'agent',
        position: { x: 310, y: 200 },
        data: {
          kind: 'retrieve',
          label: '检索知识库',
          description: '召回相似历史工单',
          config: { query: '工单 分流 处理 规则', topK: 3 },
          status: 'idle',
        },
      },
      {
        id: 'llm-1',
        type: 'agent',
        position: { x: 580, y: 200 },
        data: {
          kind: 'llm',
          label: '生成回复',
          description: '生成草稿并给出置信度',
          config: {
            model: 'forge-mock-1',
            prompt: '基于检索片段与工单原文，生成回复草稿并评估置信度。',
          },
          status: 'idle',
        },
      },
      {
        id: 'condition-1',
        type: 'agent',
        position: { x: 850, y: 200 },
        data: {
          kind: 'condition',
          label: '质量校验',
          description: '置信度 ≥ 阈值走「通过」分支',
          config: { threshold: 0.8 },
          status: 'idle',
        },
      },
      {
        id: 'output-1',
        type: 'agent',
        position: { x: 1120, y: 90 },
        data: {
          kind: 'output',
          label: '发送回复',
          description: '直接输出最终回复',
          config: { format: 'markdown' },
          status: 'idle',
        },
      },
      {
        id: 'tool-1',
        type: 'agent',
        position: { x: 1120, y: 310 },
        data: {
          kind: 'tool',
          label: '记录复核工单',
          description: '低置信度时转人工复核',
          config: { tool: 'send_webhook', args: '{"queue": "review"}' },
          status: 'idle',
        },
      },
      {
        id: 'output-2',
        type: 'agent',
        position: { x: 1390, y: 310 },
        data: {
          kind: 'output',
          label: '输出复核结果',
          description: '输出复核任务编号',
          config: { format: 'json' },
          status: 'idle',
        },
      },
    ],
    edges: [
      edge('e-trigger-retrieve', 'trigger-1', 'retrieve-1'),
      edge('e-retrieve-llm', 'retrieve-1', 'llm-1'),
      edge('e-llm-condition', 'llm-1', 'condition-1'),
      edge('e-condition-pass', 'condition-1', 'output-1', 'true'),
      edge('e-condition-review', 'condition-1', 'tool-1', 'false'),
      edge('e-tool-output', 'tool-1', 'output-2'),
    ],
  };
}

/** Deep-ish clone with all runtime statuses reset (used for reset & plan input). */
export function cloneGraph(graph: WorkflowGraph): WorkflowGraph {
  return {
    nodes: graph.nodes.map((node) => ({
      ...node,
      selected: false,
      data: {
        ...node.data,
        config: { ...node.data.config },
        status: 'idle' as const,
      },
    })),
    edges: graph.edges.map((item) => ({ ...item, selected: false })),
  };
}

/**
 * Kahn topological sort. Returns node ids in a deterministic order, or `null`
 * when the graph contains a cycle (including self-loops).
 */
export function topologicalOrder(
  nodes: readonly WorkflowNode[],
  edges: readonly WorkflowEdge[],
): string[] | null {
  const ids = new Set(nodes.map((node) => node.id));
  const orderIndex = new Map(nodes.map((node, index) => [node.id, index]));
  const indegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const node of nodes) {
    indegree.set(node.id, 0);
    adjacency.set(node.id, []);
  }

  for (const item of edges) {
    if (!ids.has(item.source) || !ids.has(item.target)) continue;
    if (item.source === item.target) return null;
    adjacency.get(item.source)?.push(item.target);
    indegree.set(item.target, (indegree.get(item.target) ?? 0) + 1);
  }

  const compare = (a: string, b: string): number =>
    (orderIndex.get(a) ?? 0) - (orderIndex.get(b) ?? 0);

  const queue = nodes
    .filter((node) => (indegree.get(node.id) ?? 0) === 0)
    .map((node) => node.id)
    .sort(compare);

  const result: string[] = [];
  while (queue.length > 0) {
    const id = queue.shift();
    if (id === undefined) break;
    result.push(id);
    for (const target of adjacency.get(id) ?? []) {
      const remaining = (indegree.get(target) ?? 0) - 1;
      indegree.set(target, remaining);
      if (remaining === 0) {
        let position = queue.length;
        while (position > 0 && compare(queue[position - 1] ?? '', target) > 0) position -= 1;
        queue.splice(position, 0, target);
      }
    }
  }

  return result.length === nodes.length ? result : null;
}

/** Would adding `source → target` close a cycle? */
export function wouldCreateCycle(
  edges: readonly WorkflowEdge[],
  source: string,
  target: string,
): boolean {
  if (source === target) return true;
  const adjacency = new Map<string, string[]>();
  for (const item of edges) {
    const list = adjacency.get(item.source);
    if (list) list.push(item.target);
    else adjacency.set(item.source, [item.target]);
  }
  const stack: string[] = [target];
  const seen = new Set<string>();
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) continue;
    if (current === source) return true;
    if (seen.has(current)) continue;
    seen.add(current);
    for (const next of adjacency.get(current) ?? []) stack.push(next);
  }
  return false;
}

export interface WorkflowIssue {
  code: 'empty-graph' | 'no-trigger' | 'no-output' | 'cycle' | 'dangling-node' | 'unknown-edge';
  severity: 'error' | 'warning';
  message: string;
  nodeId?: string;
}

export function getWorkflowIssues(
  nodes: readonly WorkflowNode[],
  edges: readonly WorkflowEdge[],
): WorkflowIssue[] {
  const issues: WorkflowIssue[] = [];
  if (nodes.length === 0) {
    issues.push({
      code: 'empty-graph',
      severity: 'error',
      message: '画布为空：请先从工具栏添加节点。',
    });
    return issues;
  }

  const ids = new Set(nodes.map((node) => node.id));
  const hasTrigger = nodes.some((node) => node.data.kind === 'trigger');
  const hasOutput = nodes.some((node) => node.data.kind === 'output');
  if (!hasTrigger) {
    issues.push({
      code: 'no-trigger',
      severity: 'error',
      message: '缺少触发节点：工作流至少需要一个「触发器」作为入口。',
    });
  }
  if (!hasOutput) {
    issues.push({
      code: 'no-output',
      severity: 'warning',
      message: '没有输出节点：运行结果不会被汇总展示。',
    });
  }

  const validEdges = edges.filter((item) => {
    const valid = ids.has(item.source) && ids.has(item.target);
    if (!valid) {
      issues.push({
        code: 'unknown-edge',
        severity: 'warning',
        message: '存在指向已删除节点的连线，运行时会自动忽略。',
      });
    }
    return valid;
  });

  const order = topologicalOrder(nodes, validEdges);
  if (order === null) {
    issues.push({
      code: 'cycle',
      severity: 'error',
      message: '存在环路：连线必须构成有向无环图。',
    });
  }

  const incoming = new Set(validEdges.map((item) => item.target));
  const outgoing = new Set(validEdges.map((item) => item.source));
  for (const node of nodes) {
    if (node.data.kind === 'trigger' || node.data.kind === 'output') continue;
    const hasIn = incoming.has(node.id);
    const hasOut = outgoing.has(node.id);
    if (!hasIn && !hasOut) {
      issues.push({
        code: 'dangling-node',
        severity: 'warning',
        message: `节点「${node.data.label}」尚未连接到流程中。`,
        nodeId: node.id,
      });
    } else if (!hasIn) {
      issues.push({
        code: 'dangling-node',
        severity: 'warning',
        message: `节点「${node.data.label}」没有上游连线，运行时会被跳过。`,
        nodeId: node.id,
      });
    } else if (!hasOut) {
      issues.push({
        code: 'dangling-node',
        severity: 'warning',
        message: `节点「${node.data.label}」没有下游连线。`,
        nodeId: node.id,
      });
    }
  }
  return issues;
}

export interface RunStep {
  nodeId: string;
  label: string;
  kind: NodeKind;
  status: 'success' | 'skipped';
  output: string;
  durationMs: number;
}

export interface RunTraceStep extends RunStep {
  state: RunStepState;
}

export type WorkflowRunPlan =
  | { ok: true; steps: RunStep[]; confidence: number | null; durationMs: number }
  | { ok: false; error: string };

const BASE_DURATION: Record<NodeKind, number> = {
  trigger: 220,
  retrieve: 520,
  llm: 760,
  tool: 480,
  condition: 240,
  output: 260,
};

function nodeDuration(node: WorkflowNode): number {
  return BASE_DURATION[node.data.kind] + (hashNumber(`${node.id}|${node.data.kind}`) % 120);
}

function pushEdge(map: Map<string, WorkflowEdge[]>, key: string, value: WorkflowEdge): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

function conditionEdgeActive(edge: WorkflowEdge, outcome: boolean): boolean {
  const handle = edge.sourceHandle ?? 'true';
  if (handle === 'true') return outcome;
  if (handle === 'false') return !outcome;
  return true;
}

/**
 * Plan a deterministic run: evaluate nodes in topological order, route
 * condition branches, skip nodes that are not reachable from an active branch,
 * and attach a simulated output + duration to every step.
 */
export function planWorkflowRun(
  nodes: readonly WorkflowNode[],
  edges: readonly WorkflowEdge[],
): WorkflowRunPlan {
  if (nodes.length === 0) return { ok: false, error: '画布为空，无法运行。' };
  if (!nodes.some((node) => node.data.kind === 'trigger')) {
    return { ok: false, error: '缺少触发节点，无法确定执行入口。' };
  }
  const order = topologicalOrder(nodes, edges);
  if (order === null) return { ok: false, error: '画布中存在环路，无法执行。' };

  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const incoming = new Map<string, WorkflowEdge[]>();
  for (const item of edges) {
    if (!nodeById.has(item.source) || !nodeById.has(item.target)) continue;
    pushEdge(incoming, item.target, item);
  }

  const executed = new Set<string>();
  const conditionOutcome = new Map<string, boolean>();
  let confidence: number | null = null;
  let totalDuration = 0;
  const steps: RunStep[] = [];

  for (const nodeId of order) {
    const node = nodeById.get(nodeId);
    if (!node) continue;
    const { kind, label, config } = node.data;

    let active = kind === 'trigger';
    if (!active) {
      for (const item of incoming.get(nodeId) ?? []) {
        if (!executed.has(item.source)) continue;
        const sourceNode = nodeById.get(item.source);
        if (sourceNode?.data.kind === 'condition') {
          if (conditionEdgeActive(item, conditionOutcome.get(item.source) ?? false)) {
            active = true;
            break;
          }
        } else {
          active = true;
          break;
        }
      }
    }

    if (!active) {
      steps.push({
        nodeId,
        label,
        kind,
        status: 'skipped',
        output: '未满足上游分支条件，已跳过。',
        durationMs: 0,
      });
      continue;
    }

    executed.add(nodeId);
    let output = '';
    const durationMs = nodeDuration(node);
    if (kind === 'trigger') {
      output = `已接收输入：${config.inputLabel || '用户输入'}`;
    } else if (kind === 'retrieve') {
      const topK = typeof config.topK === 'number' ? config.topK : 3;
      output = `检索到 ${topK} 条相关片段（query: ${config.query || '未填写'}）`;
    } else if (kind === 'llm') {
      const nodeConfidence = computeNodeConfidence(node);
      confidence = nodeConfidence;
      const chars = 180 + (hashNumber(`${node.id}|${label}`) % 220);
      output = `生成草稿 ${chars} 字 · 置信度 ${nodeConfidence.toFixed(2)}`;
    } else if (kind === 'condition') {
      const threshold = typeof config.threshold === 'number' ? config.threshold : 0.8;
      const score = confidence ?? 0.5;
      const passed = score >= threshold;
      conditionOutcome.set(nodeId, passed);
      output = `置信度 ${score.toFixed(2)} ${passed ? '≥' : '<'} 阈值 ${threshold.toFixed(2)} → ${passed ? '通过' : '需人工复核'}`;
    } else if (kind === 'tool') {
      output = `已调用工具 ${config.tool || 'search_docs'} · 返回 200 OK`;
    } else {
      output = `已输出结果（${config.format || 'markdown'}）`;
    }

    totalDuration += durationMs;
    steps.push({ nodeId, label, kind, status: 'success', output, durationMs });
  }

  return { ok: true, steps, confidence, durationMs: totalDuration };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Validate and normalise an unknown value (e.g. localStorage JSON) into a graph. */
export function normalizeGraph(raw: unknown): WorkflowGraph | null {
  if (!isRecord(raw)) return null;
  const rawNodes = raw.nodes;
  const rawEdges = raw.edges;
  if (!Array.isArray(rawNodes) || !Array.isArray(rawEdges)) return null;

  const nodes: WorkflowNode[] = [];
  for (const item of rawNodes) {
    if (!isRecord(item)) return null;
    const position = item.position;
    const data = item.data;
    if (typeof item.id !== 'string' || !isRecord(position) || !isRecord(data)) return null;
    if (typeof position.x !== 'number' || typeof position.y !== 'number') return null;
    if (typeof data.kind !== 'string' || !NODE_KINDS.includes(data.kind as NodeKind)) return null;
    if (typeof data.label !== 'string') return null;
    nodes.push({
      id: item.id,
      type: 'agent',
      position: { x: position.x, y: position.y },
      data: {
        kind: data.kind as NodeKind,
        label: data.label,
        description: typeof data.description === 'string' ? data.description : undefined,
        config: isRecord(data.config) ? (data.config as WorkflowNodeConfig) : {},
        status: 'idle',
      },
    });
  }

  const nodeIds = new Set(nodes.map((node) => node.id));
  const edges: WorkflowEdge[] = [];
  for (const item of rawEdges) {
    if (!isRecord(item)) return null;
    if (typeof item.id !== 'string' || typeof item.source !== 'string' || typeof item.target !== 'string') {
      return null;
    }
    if (!nodeIds.has(item.source) || !nodeIds.has(item.target)) continue;
    edges.push({
      id: item.id,
      source: item.source,
      target: item.target,
      sourceHandle: typeof item.sourceHandle === 'string' ? item.sourceHandle : undefined,
      type: 'smoothstep',
    });
  }
  return { nodes, edges };
}

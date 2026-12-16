import { describe, expect, it } from 'vitest';
import {
  NODE_KINDS,
  NODE_KIND_META,
  cloneGraph,
  computeNodeConfidence,
  createDefaultGraph,
  createWorkflowNode,
  getWorkflowIssues,
  normalizeGraph,
  planWorkflowRun,
  topologicalOrder,
  wouldCreateCycle,
  type WorkflowEdge,
  type WorkflowGraph,
  type WorkflowNode,
} from '~/lib/workflow';

function graphWithThreshold(threshold: number): WorkflowGraph {
  const graph = createDefaultGraph();
  return {
    nodes: graph.nodes.map((node) =>
      node.id === 'condition-1'
        ? { ...node, data: { ...node.data, config: { ...node.data.config, threshold } } }
        : node,
    ),
    edges: graph.edges,
  };
}

describe('workflow node factory', () => {
  it('creates unique ids per kind and copies default metadata', () => {
    const first = createWorkflowNode('llm', { x: 10.4, y: 20.6 });
    expect(first.id).toBe('llm-1');
    expect(first.type).toBe('agent');
    expect(first.position).toEqual({ x: 10, y: 21 });
    expect(first.data.kind).toBe('llm');
    expect(first.data.label).toBe(NODE_KIND_META.llm.defaultLabel);
    expect(first.data.status).toBe('idle');
    expect(first.data.config.model).toBe('forge-mock-1');

    const second = createWorkflowNode('llm', { x: 0, y: 0 }, [first.id]);
    expect(second.id).toBe('llm-2');
  });

  it('applies overrides and merges config', () => {
    const node = createWorkflowNode('condition', { x: 0, y: 0 }, [], {
      label: '人工阈值',
      config: { threshold: 0.95 },
    });
    expect(node.data.label).toBe('人工阈值');
    expect(node.data.config.threshold).toBe(0.95);
  });

  it('ships metadata for every node kind', () => {
    for (const kind of NODE_KINDS) {
      expect(NODE_KIND_META[kind].kind).toBe(kind);
      expect(NODE_KIND_META[kind].label.length).toBeGreaterThan(0);
    }
  });
});

describe('default graph', () => {
  it('has a trigger, an output, a condition and no validation errors', () => {
    const graph = createDefaultGraph();
    const issues = getWorkflowIssues(graph.nodes, graph.edges);
    expect(issues.filter((issue) => issue.severity === 'error')).toEqual([]);
    expect(issues).toEqual([]);
    expect(graph.nodes.some((node) => node.data.kind === 'trigger')).toBe(true);
    expect(graph.nodes.some((node) => node.data.kind === 'output')).toBe(true);
    expect(graph.nodes.some((node) => node.data.kind === 'condition')).toBe(true);
  });

  it('produces a deterministic topological order', () => {
    const graph = createDefaultGraph();
    expect(topologicalOrder(graph.nodes, graph.edges)).toEqual([
      'trigger-1',
      'retrieve-1',
      'llm-1',
      'condition-1',
      'output-1',
      'tool-1',
      'output-2',
    ]);
  });

  it('rejects cyclic graphs in topologicalOrder', () => {
    const graph = createDefaultGraph();
    const cyclic: WorkflowEdge[] = [
      ...graph.edges,
      { id: 'loop', source: 'output-1', target: 'retrieve-1', type: 'smoothstep' },
    ];
    expect(topologicalOrder(graph.nodes, cyclic)).toBeNull();
  });

  it('detects self-loops as cycles', () => {
    const graph = createDefaultGraph();
    const selfLoop: WorkflowEdge[] = [
      ...graph.edges,
      { id: 'self', source: 'llm-1', target: 'llm-1', type: 'smoothstep' },
    ];
    expect(topologicalOrder(graph.nodes, selfLoop)).toBeNull();
  });
});

describe('wouldCreateCycle', () => {
  const graph = createDefaultGraph();

  it('returns true when the target can already reach the source', () => {
    expect(wouldCreateCycle(graph.edges, 'output-1', 'retrieve-1')).toBe(true);
    expect(wouldCreateCycle(graph.edges, 'tool-1', 'llm-1')).toBe(true);
  });

  it('returns true for self connections', () => {
    expect(wouldCreateCycle(graph.edges, 'llm-1', 'llm-1')).toBe(true);
  });

  it('returns false for a safe new edge', () => {
    expect(wouldCreateCycle(graph.edges, 'trigger-1', 'output-2')).toBe(false);
    expect(wouldCreateCycle(graph.edges, 'retrieve-1', 'tool-1')).toBe(false);
  });
});

describe('getWorkflowIssues', () => {
  it('flags an empty graph as an error', () => {
    expect(getWorkflowIssues([], [])).toEqual([
      expect.objectContaining({ code: 'empty-graph', severity: 'error' }),
    ]);
  });

  it('flags a missing trigger as an error', () => {
    const node = createWorkflowNode('llm', { x: 0, y: 0 });
    const issues = getWorkflowIssues([node], []);
    expect(issues.some((issue) => issue.code === 'no-trigger' && issue.severity === 'error')).toBe(true);
    expect(issues.some((issue) => issue.code === 'dangling-node' && issue.severity === 'warning')).toBe(true);
  });

  it('flags a missing output as a warning, not a blocking error', () => {
    const graph = createDefaultGraph();
    const nodes = graph.nodes.filter((node) => node.data.kind !== 'output');
    const ids = new Set(nodes.map((node) => node.id));
    const edges = graph.edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target));
    const issues = getWorkflowIssues(nodes, edges);
    expect(issues.some((issue) => issue.code === 'no-output' && issue.severity === 'warning')).toBe(true);
    expect(issues.filter((issue) => issue.severity === 'error')).toEqual([]);
  });

  it('flags cycles as errors and dangling nodes as warnings', () => {
    const graph = createDefaultGraph();
    const isolated = createWorkflowNode('tool', { x: 0, y: 0 }, graph.nodes.map((node) => node.id));
    const nodes = [...graph.nodes, isolated];
    const edges = [...graph.edges, { id: 'loop', source: 'output-2', target: 'retrieve-1', type: 'smoothstep' }];
    const issues = getWorkflowIssues(nodes, edges);
    expect(issues.some((issue) => issue.code === 'cycle' && issue.severity === 'error')).toBe(true);
    expect(
      issues.some(
        (issue) =>
          issue.code === 'dangling-node' && issue.severity === 'warning' && issue.nodeId === isolated.id,
      ),
    ).toBe(true);
  });
});

describe('planWorkflowRun', () => {
  it('executes the passing branch and skips the review branch for the default graph', () => {
    const graph = createDefaultGraph();
    const llm = graph.nodes.find((node) => node.id === 'llm-1') as WorkflowNode;
    expect(computeNodeConfidence(llm)).toBe(0.88);

    const plan = planWorkflowRun(graph.nodes, graph.edges);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;

    expect(plan.confidence).toBe(0.88);
    expect(plan.steps.map((step) => [step.nodeId, step.status])).toEqual([
      ['trigger-1', 'success'],
      ['retrieve-1', 'success'],
      ['llm-1', 'success'],
      ['condition-1', 'success'],
      ['output-1', 'success'],
      ['tool-1', 'skipped'],
      ['output-2', 'skipped'],
    ]);

    const condition = plan.steps.find((step) => step.nodeId === 'condition-1');
    expect(condition?.output).toContain('0.88');
    expect(condition?.output).toContain('通过');
    const skipped = plan.steps.find((step) => step.nodeId === 'tool-1');
    expect(skipped?.output).toContain('跳过');
    expect(skipped?.durationMs).toBe(0);
    for (const step of plan.steps.filter((item) => item.status === 'success')) {
      expect(step.durationMs).toBeGreaterThan(0);
      expect(step.output.length).toBeGreaterThan(0);
    }
    expect(plan.durationMs).toBe(
      plan.steps.reduce((total, step) => total + step.durationMs, 0),
    );
  });

  it('routes the failing branch when the threshold is above the LLM confidence', () => {
    const graph = graphWithThreshold(0.95);
    const plan = planWorkflowRun(graph.nodes, graph.edges);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;

    const statuses = Object.fromEntries(plan.steps.map((step) => [step.nodeId, step.status]));
    expect(statuses['output-1']).toBe('skipped');
    expect(statuses['tool-1']).toBe('success');
    expect(statuses['output-2']).toBe('success');

    const condition = plan.steps.find((step) => step.nodeId === 'condition-1');
    expect(condition?.output).toContain('需人工复核');
    const tool = plan.steps.find((step) => step.nodeId === 'tool-1');
    expect(tool?.output).toContain('send_webhook');
  });

  it('is deterministic across repeated runs', () => {
    const graph = createDefaultGraph();
    expect(planWorkflowRun(graph.nodes, graph.edges)).toEqual(planWorkflowRun(graph.nodes, graph.edges));
  });

  it('refuses to run an empty graph, a graph without trigger or with a cycle', () => {
    expect(planWorkflowRun([], [])).toEqual({ ok: false, error: '画布为空，无法运行。' });

    const graph = createDefaultGraph();
    const withoutTrigger = graph.nodes.filter((node) => node.data.kind !== 'trigger');
    expect(planWorkflowRun(withoutTrigger, graph.edges)).toMatchObject({ ok: false });

    const cyclicEdges = [...graph.edges, { id: 'loop', source: 'output-1', target: 'llm-1', type: 'smoothstep' }];
    expect(planWorkflowRun(graph.nodes, cyclicEdges)).toMatchObject({ ok: false });
  });

  it('ignores edges that reference deleted nodes', () => {
    const graph = createDefaultGraph();
    const ghostEdge = { id: 'ghost', source: 'ghost-node', target: 'llm-1', type: 'smoothstep' };
    const plan = planWorkflowRun(graph.nodes, [...graph.edges, ghostEdge]);
    expect(plan.ok).toBe(true);
  });
});

describe('cloneGraph & normalizeGraph', () => {
  it('cloneGraph resets runtime statuses and keeps the structure', () => {
    const graph = createDefaultGraph();
    graph.nodes[0]!.data.status = 'success';
    graph.edges[0]!.selected = true;
    const clone = cloneGraph(graph);
    expect(clone.nodes[0]?.data.status).toBe('idle');
    expect(clone.edges[0]?.selected).toBe(false);
    expect(clone.nodes.map((node) => node.id)).toEqual(graph.nodes.map((node) => node.id));
    // deep copy: mutating the clone does not touch the source
    clone.nodes[0]!.data.config.inputLabel = 'changed';
    expect(graph.nodes[0]?.data.config.inputLabel).not.toBe('changed');
  });

  it('normalizeGraph round-trips a serialized default graph', () => {
    const graph = createDefaultGraph();
    const parsed = JSON.parse(JSON.stringify(graph)) as unknown;
    const normalized = normalizeGraph(parsed);
    expect(normalized).not.toBeNull();
    expect(normalized?.nodes.map((node) => node.id)).toEqual(graph.nodes.map((node) => node.id));
    expect(normalized?.edges.map((edge) => edge.id)).toEqual(graph.edges.map((edge) => edge.id));
    expect(normalized?.nodes.every((node) => node.data.status === 'idle')).toBe(true);
  });

  it('normalizeGraph rejects malformed input and drops edges to missing nodes', () => {
    expect(normalizeGraph(null)).toBeNull();
    expect(normalizeGraph({ nodes: 'nope', edges: [] })).toBeNull();
    expect(
      normalizeGraph({
        nodes: [{ id: 'a', position: { x: '1', y: 2 }, data: { kind: 'llm', label: 'x' } }],
        edges: [],
      }),
    ).toBeNull();
    expect(
      normalizeGraph({
        nodes: [{ id: 'a', position: { x: 1, y: 2 }, data: { kind: 'unknown', label: 'x' } }],
        edges: [],
      }),
    ).toBeNull();

    const result = normalizeGraph({
      nodes: [{ id: 'a', position: { x: 1, y: 2 }, data: { kind: 'trigger', label: '入口' } }],
      edges: [{ id: 'e1', source: 'a', target: 'missing' }],
    });
    expect(result?.nodes).toHaveLength(1);
    expect(result?.edges).toEqual([]);
  });
});

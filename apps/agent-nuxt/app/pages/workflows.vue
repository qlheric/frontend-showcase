<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue';
import { UiBadge, UiButton, addToast } from '@showcase/ui-vue';
import type { Connection, XYPosition } from '@xyflow/vue';
import type {
  NodeKind,
  NodeRunStatus,
  RunState,
  RunTraceStep,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeConfig,
  WorkflowNodeData,
} from '~/lib/workflow';
import {
  NODE_KINDS,
  NODE_KIND_META,
  createDefaultGraph,
  createWorkflowNode,
  getWorkflowIssues,
  planWorkflowRun,
  wouldCreateCycle,
} from '~/lib/workflow';
import type { IconName } from '~/lib/icons';
import AppIcon from '~/components/AppIcon.vue';
import WorkflowInspector from '~/components/WorkflowInspector.vue';

useSeoMeta({
  title: '工作流画布 · Forge',
  description:
    '基于 @xyflow/vue 的可视化 Agent 工作流画布：添加、连接、移动、删除节点，节点检查器与可运行的模拟执行。',
  ogTitle: '工作流画布 · Forge',
  ogDescription: '可视化编排 Agent 节点，并按拓扑顺序模拟运行。',
  ogType: 'website',
});

// The canvas needs browser layout measurement, so the Vue Flow bundle is loaded
// on the client only (keeps SSR output stable and the landing bundle lean).
const WorkflowCanvas = defineAsyncComponent(() => import('~/components/WorkflowCanvas.vue'));

interface WorkflowCanvasExposed {
  getCenterPosition: () => XYPosition;
}

const graph = createDefaultGraph();
const nodes = ref<WorkflowNode[]>(graph.nodes);
const edges = ref<WorkflowEdge[]>(graph.edges);
const selectedId = ref<string | null>(null);
const canvasRef = ref<WorkflowCanvasExposed | null>(null);

const runState = ref<RunState>('idle');
const runError = ref<string | null>(null);
const trace = ref<RunTraceStep[]>([]);
let runToken = 0;

const KIND_ICONS: Record<NodeKind, IconName> = {
  trigger: 'play',
  retrieve: 'search',
  llm: 'spark',
  tool: 'terminal',
  condition: 'branch',
  output: 'send',
};

const paletteItems = NODE_KINDS.map((kind) => ({ ...NODE_KIND_META[kind], icon: KIND_ICONS[kind] }));

const selectedNode = computed(() => nodes.value.find((node) => node.id === selectedId.value) ?? null);
const issues = computed(() => getWorkflowIssues(nodes.value, edges.value));
const blockingIssues = computed(() => issues.value.filter((issue) => issue.severity === 'error'));
const warningCount = computed(() => issues.value.filter((issue) => issue.severity === 'warning').length);
const canRun = computed(() => runState.value !== 'running' && blockingIssues.value.length === 0);
const isRunning = computed(() => runState.value === 'running');

function sleep(ms: number): Promise<void> {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}

function setNodeStatus(id: string, status: NodeRunStatus) {
  nodes.value = nodes.value.map((node) =>
    node.id === id && node.data.status !== status
      ? { ...node, data: { ...node.data, status } }
      : node,
  );
}

function clearRunVisuals() {
  runToken += 1;
  runState.value = 'idle';
  runError.value = null;
  trace.value = [];
  if (nodes.value.some((node) => node.data.status !== 'idle')) {
    nodes.value = nodes.value.map((node) =>
      node.data.status === 'idle' ? node : { ...node, data: { ...node.data, status: 'idle' } },
    );
  }
}

function stopRun() {
  if (runState.value !== 'running') return;
  runToken += 1;
  runState.value = 'cancelled';
  trace.value = trace.value.map((step) =>
    step.state === 'running' ? { ...step, state: 'pending' } : step,
  );
  nodes.value = nodes.value.map((node) =>
    node.data.status === 'running' ? { ...node, data: { ...node.data, status: 'idle' } } : node,
  );
  addToast({
    title: '已停止运行',
    description: '正在运行的节点已回退为待运行状态。',
    tone: 'info',
    duration: 2400,
  });
}

async function runWorkflow() {
  if (runState.value === 'running') return;
  const plan = planWorkflowRun(nodes.value, edges.value);
  runError.value = null;
  if (!plan.ok) {
    runState.value = 'error';
    runError.value = plan.error;
    addToast({ title: '无法运行', description: plan.error, tone: 'danger', duration: 3200 });
    return;
  }

  const token = ++runToken;
  runState.value = 'running';
  trace.value = plan.steps.map((step) => ({ ...step, state: 'pending' as const }));
  nodes.value = nodes.value.map((node) => ({
    ...node,
    data: { ...node.data, status: 'idle' as const },
  }));

  let executed = 0;
  let skipped = 0;
  for (let index = 0; index < plan.steps.length; index += 1) {
    if (token !== runToken) return;
    const step = plan.steps[index];
    const entry = trace.value[index];
    if (!step || !entry) continue;

    if (step.status === 'skipped') {
      entry.state = 'skipped';
      skipped += 1;
      setNodeStatus(step.nodeId, 'skipped');
      await sleep(200);
      continue;
    }

    entry.state = 'running';
    setNodeStatus(step.nodeId, 'running');
    await sleep(step.durationMs);
    if (token !== runToken) return;
    entry.state = 'success';
    executed += 1;
    setNodeStatus(step.nodeId, 'success');
  }

  if (token !== runToken) return;
  runState.value = 'done';
  addToast({
    title: '运行完成',
    description: `执行 ${executed} 个节点${skipped > 0 ? `，跳过 ${skipped} 个分支节点` : ''}，模拟总耗时 ${(plan.durationMs / 1000).toFixed(2)}s。`,
    tone: 'success',
    duration: 3600,
  });
}

function addNode(kind: NodeKind) {
  if (isRunning.value) {
    addToast({ title: '运行中无法添加节点', tone: 'warning', duration: 2200 });
    return;
  }
  const ids = new Set(nodes.value.map((node) => node.id));
  const center = canvasRef.value?.getCenterPosition() ?? { x: 360, y: 320 };
  const offset = (nodes.value.length % 5) * 28;
  const node = createWorkflowNode(
    kind,
    { x: center.x - 107 + offset, y: center.y - 44 + offset },
    ids,
  );
  clearRunVisuals();
  nodes.value = [...nodes.value, node];
  selectedId.value = node.id;
  addToast({
    title: `已添加「${NODE_KIND_META[kind].label}」节点`,
    description: '拖拽右侧圆点到另一个节点即可连线。',
    tone: 'info',
    duration: 2400,
  });
}

function deleteNode(id: string) {
  const target = nodes.value.find((node) => node.id === id);
  if (!target) return;
  if (isRunning.value) stopRun();
  clearRunVisuals();
  nodes.value = nodes.value.filter((node) => node.id !== id);
  edges.value = edges.value.filter((edge) => edge.source !== id && edge.target !== id);
  if (selectedId.value === id) selectedId.value = null;
  addToast({
    title: '节点已删除',
    description: `「${target.data.label}」及其连线已移除。`,
    tone: 'info',
    duration: 2200,
  });
}

function resetGraph() {
  clearRunVisuals();
  const fresh = createDefaultGraph();
  nodes.value = fresh.nodes;
  edges.value = fresh.edges;
  selectedId.value = null;
  addToast({ title: '已重置为示例工作流', tone: 'info', duration: 2200 });
}

function handleConnect(connection: Connection) {
  if (isRunning.value) {
    addToast({ title: '运行中无法修改连线', tone: 'warning', duration: 2200 });
    return;
  }
  const { source, target } = connection;
  if (!source || !target) return;
  if (source === target) {
    addToast({ title: '不能连接到自身', tone: 'warning', duration: 2200 });
    return;
  }
  const sourceNode = nodes.value.find((node) => node.id === source);
  const targetNode = nodes.value.find((node) => node.id === target);
  if (!sourceNode || !targetNode) return;

  if (sourceNode.data.kind === 'output' || targetNode.data.kind === 'trigger') {
    addToast({
      title: '连线方向无效',
      description: '输出节点不能再连接下游，触发节点不能接收上游。',
      tone: 'warning',
      duration: 2600,
    });
    return;
  }
  if (
    sourceNode.data.kind === 'condition' &&
    connection.sourceHandle !== 'true' &&
    connection.sourceHandle !== 'false'
  ) {
    addToast({
      title: '请从条件节点的分支圆点连线',
      description: '条件节点右侧有「通过」与「需复核」两个出边。',
      tone: 'warning',
      duration: 2600,
    });
    return;
  }

  const sourceHandle = connection.sourceHandle ?? undefined;
  const duplicate = edges.value.some(
    (edge) =>
      edge.source === source &&
      edge.target === target &&
      (edge.sourceHandle ?? undefined) === sourceHandle,
  );
  if (duplicate) {
    addToast({ title: '这条连线已经存在', tone: 'info', duration: 2000 });
    return;
  }
  if (wouldCreateCycle(edges.value, source, target)) {
    addToast({
      title: '不能形成环路',
      description: '工作流必须是有向无环图，请换一条连线。',
      tone: 'warning',
      duration: 2600,
    });
    return;
  }

  clearRunVisuals();
  edges.value = [
    ...edges.value,
    {
      id: `edge-${source}-${target}-${sourceHandle ?? 'default'}-${Date.now().toString(36)}`,
      source,
      target,
      sourceHandle,
      type: 'smoothstep',
    },
  ];
}

function updateNodeData(id: string, patch: Partial<WorkflowNodeData>) {
  if (isRunning.value) stopRun();
  clearRunVisuals();
  nodes.value = nodes.value.map((node) =>
    node.id === id ? { ...node, data: { ...node.data, ...patch } } : node,
  );
}

function updateNodeConfig(id: string, patch: Partial<WorkflowNodeConfig>) {
  if (isRunning.value) stopRun();
  clearRunVisuals();
  nodes.value = nodes.value.map((node) =>
    node.id === id
      ? { ...node, data: { ...node.data, config: { ...node.data.config, ...patch } } }
      : node,
  );
}

function handleLabel(value: string) {
  if (selectedId.value) updateNodeData(selectedId.value, { label: value });
}

function handleDescription(value: string) {
  if (selectedId.value) updateNodeData(selectedId.value, { description: value });
}

function handleConfig(patch: Partial<WorkflowNodeConfig>) {
  if (selectedId.value) updateNodeConfig(selectedId.value, patch);
}

function onWindowKeydown(event: KeyboardEvent) {
  if (event.key !== 'Delete' && event.key !== 'Backspace') return;
  const id = selectedId.value;
  if (!id) return;
  const target = event.target as HTMLElement | null;
  if (target) {
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
  }
  event.preventDefault();
  deleteNode(id);
}

onMounted(() => {
  window.addEventListener('keydown', onWindowKeydown);
});

onBeforeUnmount(() => {
  runToken += 1;
  window.removeEventListener('keydown', onWindowKeydown);
});
</script>

<template>
  <div class="workflow-page">
    <header class="workflow-head page">
      <div class="workflow-head__copy">
        <p class="section-eyebrow mono">WORKFLOW CANVAS</p>
        <h1 class="workflow-head__title">把 Agent 流程搬上画布</h1>
        <p class="workflow-head__desc">
          添加、连接、移动、删除节点，在右侧检查器里调整参数，然后点击「运行模拟」：
          节点会按拓扑顺序依次执行，条件节点按置信度阈值选择分支。
        </p>
      </div>
      <div class="workflow-head__stats">
        <UiBadge tone="neutral" size="sm">{{ nodes.length }} 节点</UiBadge>
        <UiBadge tone="neutral" size="sm">{{ edges.length }} 连线</UiBadge>
        <UiBadge v-if="blockingIssues.length" tone="danger" size="sm" dot>配置有误</UiBadge>
        <UiBadge v-else-if="warningCount" tone="warning" size="sm" dot>{{ warningCount }} 条提醒</UiBadge>
        <UiBadge v-else tone="success" size="sm" dot>可以运行</UiBadge>
      </div>
    </header>

    <div class="workbench page">
      <section class="canvas-col" aria-label="工作流画布">
        <div class="canvas-toolbar">
          <div class="canvas-toolbar__group">
            <UiButton
              variant="primary"
              size="sm"
              :disabled="!canRun"
              :loading="isRunning"
              @click="runWorkflow"
            >
              <template #icon><AppIcon name="play" :size="13" /></template>
              {{ isRunning ? '运行中…' : '运行模拟' }}
            </UiButton>
            <UiButton v-if="isRunning" variant="secondary" size="sm" @click="stopRun">
              <template #icon><AppIcon name="stop" :size="12" /></template>
              停止
            </UiButton>
            <UiButton variant="ghost" size="sm" :disabled="isRunning" @click="resetGraph">
              <template #icon><AppIcon name="refresh" :size="13" /></template>
              重置示例
            </UiButton>
          </div>

          <div class="canvas-toolbar__palette" role="group" aria-label="添加节点">
            <span class="canvas-toolbar__label">添加节点</span>
            <button
              v-for="item in paletteItems"
              :key="item.kind"
              type="button"
              class="palette-btn"
              :disabled="isRunning"
              :title="item.hint"
              :aria-label="`添加${item.label}节点`"
              @click="addNode(item.kind)"
            >
              <AppIcon :name="item.icon" :size="14" />
              <span>{{ item.label }}</span>
            </button>
          </div>
        </div>

        <p v-if="blockingIssues.length" class="canvas-alert" role="alert">
          <AppIcon name="alert" :size="15" />
          <span>{{ blockingIssues[0]?.message }}</span>
        </p>

        <div class="canvas-frame">
          <ClientOnly>
            <WorkflowCanvas
              ref="canvasRef"
              v-model:nodes="nodes"
              v-model:edges="edges"
              v-model:selected-id="selectedId"
              @connect="handleConnect"
            />
            <template #fallback>
              <div class="canvas-loading" role="status">
                <span class="canvas-loading__spinner" aria-hidden="true" />
                <span>正在加载画布…</span>
              </div>
            </template>
          </ClientOnly>
        </div>
      </section>

      <div class="inspector-col">
        <WorkflowInspector
          :node="selectedNode"
          :issues="issues"
          :steps="trace"
          :run-state="runState"
          :run-error="runError"
          @update:label="handleLabel"
          @update:description="handleDescription"
          @update:config="handleConfig"
          @delete="deleteNode"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.workflow-page {
  display: flex;
  flex-direction: column;
  min-height: calc(100dvh - var(--layout-header-height));
  padding-bottom: var(--space-5);
  background:
    radial-gradient(50% 50% at 15% 0%, color-mix(in srgb, var(--color-action-primary-bg) 9%, transparent), transparent 70%),
    var(--color-bg-canvas);
}

.workflow-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-4);
  padding-block: var(--space-6) var(--space-4);
}

.workflow-head__copy {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 720px;
}

.section-eyebrow {
  color: var(--color-text-brand);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
  letter-spacing: 0.1em;
}

.workflow-head__title {
  color: var(--color-text-primary);
  font-size: clamp(1.5rem, 2.6vw, var(--font-size-3xl));
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.02em;
  line-height: var(--font-line-height-tight);
}

.workflow-head__desc {
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  line-height: var(--font-line-height-relaxed);
}

.workflow-head__stats {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.workbench {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 336px;
  gap: var(--space-4);
  flex: 1 1 auto;
  min-height: 0;
}

.canvas-col {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  min-height: 0;
}

.canvas-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2) var(--space-4);
  padding: 8px 10px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg);
  background-color: var(--color-bg-surface);
}

.canvas-toolbar__group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.canvas-toolbar__palette {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
}

.canvas-toolbar__label {
  margin-inline-end: 2px;
  color: var(--color-text-tertiary);
  font-size: 11px;
  font-weight: var(--font-weight-medium);
  letter-spacing: 0.04em;
}

.palette-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding-inline: 8px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-canvas);
  color: var(--color-text-secondary);
  font-size: 11px;
  font-weight: var(--font-weight-medium);
  cursor: pointer;
  transition:
    border-color var(--motion-duration-fast) var(--motion-easing-standard),
    background-color var(--motion-duration-fast) var(--motion-easing-standard),
    color var(--motion-duration-fast) var(--motion-easing-standard);
}

.palette-btn:hover:not(:disabled) {
  border-color: var(--color-border-brand);
  background-color: var(--color-bg-brand-subtle);
  color: var(--color-text-brand);
}

.palette-btn:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.palette-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.canvas-alert {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 8px 12px;
  border: 1px solid var(--color-feedback-danger-border);
  border-radius: var(--radius-md);
  background-color: var(--color-feedback-danger-bg);
  color: var(--color-feedback-danger-text);
  font-size: var(--font-size-xs);
}

.canvas-frame {
  position: relative;
  flex: 1 1 auto;
  height: clamp(440px, 62vh, 720px);
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg);
  background-color: var(--color-bg-surface);
  background-image:
    radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--color-border-default) 55%, transparent) 1px, transparent 0);
  background-size: 22px 22px;
  box-shadow: var(--shadow-sm);
}

.canvas-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  width: 100%;
  height: 100%;
  color: var(--color-text-tertiary);
  font-size: var(--font-size-sm);
}

.canvas-loading__spinner {
  width: 16px;
  height: 16px;
  border: 2px solid var(--color-border-brand);
  border-top-color: transparent;
  border-radius: var(--radius-full);
  animation: forge-spin 0.7s linear infinite;
}

.inspector-col {
  min-height: 0;
  height: clamp(440px, 62vh, 720px);
}

@media (max-width: 1080px) {
  .workbench {
    grid-template-columns: minmax(0, 1fr);
  }

  .inspector-col {
    height: auto;
  }

  .inspector-col > * {
    height: auto;
    max-height: none;
  }
}

@media (max-width: 640px) {
  .workflow-head {
    padding-block: var(--space-4) var(--space-3);
  }

  .canvas-frame {
    height: 64vh;
  }
}
</style>

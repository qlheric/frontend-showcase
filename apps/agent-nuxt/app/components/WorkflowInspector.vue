<script setup lang="ts">
import { computed } from 'vue';
import { UiBadge, UiButton, UiField, UiInput, UiSelect, type SelectOption } from '@showcase/ui-vue';
import type {
  NodeKind,
  RunState,
  RunTraceStep,
  WorkflowIssue,
  WorkflowNode,
  WorkflowNodeConfig,
} from '~/lib/workflow';
import {
  MODEL_OPTIONS,
  NODE_KIND_META,
  OUTPUT_FORMAT_OPTIONS,
  TOOL_OPTIONS,
} from '~/lib/workflow';
import { TOOL_LABELS } from '#shared/chat';
import { formatDuration } from '~/lib/format';
import AppIcon from './AppIcon.vue';
import AppTextarea from './AppTextarea.vue';

const props = withDefaults(
  defineProps<{
    node: WorkflowNode | null;
    issues?: WorkflowIssue[];
    steps?: RunTraceStep[];
    runState?: RunState;
    runError?: string | null;
  }>(),
  { issues: () => [], steps: () => [], runState: 'idle', runError: null },
);

const emit = defineEmits<{
  'update:label': [value: string];
  'update:description': [value: string];
  'update:config': [patch: Partial<WorkflowNodeConfig>];
  delete: [id: string];
}>();

const modelOptions: SelectOption[] = MODEL_OPTIONS.map((value) => ({ value, label: value }));
const toolOptions: SelectOption[] = TOOL_OPTIONS.map((value) => ({
  value,
  label: `${value} · ${TOOL_LABELS[value] ?? '工具'}`,
}));
const formatOptions: SelectOption[] = OUTPUT_FORMAT_OPTIONS.map((value) => ({ value, label: value }));
const THRESHOLD_VALUES = [0.6, 0.7, 0.8, 0.9, 0.95];
const thresholdOptions: SelectOption[] = THRESHOLD_VALUES.map((value) => ({
  value: String(value),
  label: value.toFixed(2),
}));

const kind = computed<NodeKind | null>(() => props.node?.data.kind ?? null);
const kindLabel = computed(() => (kind.value ? NODE_KIND_META[kind.value].label : ''));
const config = computed<WorkflowNodeConfig>(() => props.node?.data.config ?? {});
const thresholdValue = computed(() => String(config.value.threshold ?? 0.8));

const kindTone = computed(() => {
  if (kind.value === 'condition') return 'warning' as const;
  if (kind.value === 'output') return 'success' as const;
  return 'brand' as const;
});

function onLabel(value: string) {
  emit('update:label', value);
}

function onDescription(value: string) {
  emit('update:description', value);
}

function onConfig<K extends keyof WorkflowNodeConfig>(key: K, value: WorkflowNodeConfig[K]) {
  emit('update:config', { [key]: value } as Partial<WorkflowNodeConfig>);
}

function onTopK(value: string) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return;
  emit('update:config', { topK: Math.min(10, Math.max(1, parsed)) });
}

function onThreshold(value: string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return;
  emit('update:config', { threshold: parsed });
}

const runStateLabel: Record<RunState, string> = {
  idle: '待运行',
  running: '运行中',
  done: '已完成',
  cancelled: '已停止',
  error: '运行失败',
};

const runStateTone: Record<RunState, 'neutral' | 'brand' | 'success' | 'warning' | 'danger'> = {
  idle: 'neutral',
  running: 'brand',
  done: 'success',
  cancelled: 'warning',
  error: 'danger',
};

const stepStateLabel: Record<RunTraceStep['state'], string> = {
  pending: '待执行',
  running: '运行中',
  success: '完成',
  skipped: '已跳过',
  error: '失败',
};

const stepStateTone: Record<
  RunTraceStep['state'],
  'neutral' | 'brand' | 'success' | 'warning' | 'danger'
> = {
  pending: 'neutral',
  running: 'brand',
  success: 'success',
  skipped: 'neutral',
  error: 'danger',
};

const issueTone = { error: 'danger', warning: 'warning' } as const;
const issueLabel = { error: '错误', warning: '提醒' } as const;
</script>

<template>
  <aside class="inspector" aria-label="节点检查器与运行轨迹">
    <section class="inspector__section" aria-labelledby="inspector-node-title">
      <header class="inspector__head">
        <h2 id="inspector-node-title" class="inspector__title">节点检查器</h2>
        <UiBadge v-if="node && kind" :tone="kindTone" size="sm">{{ kindLabel }}</UiBadge>
      </header>

      <div v-if="node" class="inspector__form">
        <UiField label="节点名称">
          <UiInput :model-value="node.data.label" :maxlength="24" @update:model-value="onLabel" />
        </UiField>

        <UiField label="备注" hint="仅用于画布说明，不影响运行。">
          <UiInput
            :model-value="node.data.description ?? ''"
            placeholder="这个节点负责什么？"
            :maxlength="60"
            @update:model-value="onDescription"
          />
        </UiField>

        <template v-if="kind === 'trigger'">
          <UiField label="输入标签" hint="运行轨迹中显示的输入名称。">
            <UiInput
              :model-value="config.inputLabel ?? ''"
              placeholder="用户输入"
              @update:model-value="onConfig('inputLabel', $event)"
            />
          </UiField>
        </template>

        <template v-else-if="kind === 'retrieve'">
          <UiField label="检索问题">
            <AppTextarea
              :model-value="config.query ?? ''"
              :rows="2"
              placeholder="要检索的问题或关键词"
              @update:model-value="onConfig('query', $event)"
            />
          </UiField>
          <UiField label="Top-K" hint="召回片段数量（1–10）。">
            <UiInput
              type="number"
              :model-value="config.topK ?? 3"
              min="1"
              max="10"
              step="1"
              @update:model-value="onTopK"
            />
          </UiField>
        </template>

        <template v-else-if="kind === 'llm'">
          <UiField label="模型">
            <UiSelect
              :model-value="config.model ?? 'forge-mock-1'"
              :options="modelOptions"
              @update:model-value="onConfig('model', $event)"
            />
          </UiField>
          <UiField label="提示词">
            <AppTextarea
              :model-value="config.prompt ?? ''"
              :rows="4"
              placeholder="描述模型需要完成的任务"
              @update:model-value="onConfig('prompt', $event)"
            />
          </UiField>
        </template>

        <template v-else-if="kind === 'tool'">
          <UiField label="工具">
            <UiSelect
              :model-value="config.tool ?? 'search_docs'"
              :options="toolOptions"
              @update:model-value="onConfig('tool', $event)"
            />
          </UiField>
          <UiField label="参数（JSON）" hint="模拟运行只展示调用摘要，不校验 JSON。">
            <AppTextarea
              :model-value="config.args ?? '{}'"
              :rows="3"
              mono
              placeholder='{"topK": 3}'
              @update:model-value="onConfig('args', $event)"
            />
          </UiField>
        </template>

        <template v-else-if="kind === 'condition'">
          <UiField label="置信度阈值" hint="上游 LLM 置信度 ≥ 阈值走「通过」分支，否则走「需复核」分支。">
            <UiSelect
              :model-value="thresholdValue"
              :options="thresholdOptions"
              @update:model-value="onThreshold"
            />
          </UiField>
        </template>

        <template v-else-if="kind === 'output'">
          <UiField label="输出格式">
            <UiSelect
              :model-value="config.format ?? 'markdown'"
              :options="formatOptions"
              @update:model-value="onConfig('format', $event)"
            />
          </UiField>
        </template>

        <div class="inspector__danger">
          <UiButton variant="danger" size="sm" @click="emit('delete', node.id)">
            <template #icon><AppIcon name="trash" :size="14" /></template>
            删除节点
          </UiButton>
          <span class="inspector__danger-hint">也可以选中节点后按 Delete。</span>
        </div>
      </div>

      <p v-else class="inspector__hint">
        点击画布中的节点查看与编辑属性。拖拽节点右侧的圆点建立连线，按 <kbd>Delete</kbd> 删除选中节点。
      </p>
    </section>

    <section class="inspector__section" aria-labelledby="inspector-run-title">
      <header class="inspector__head">
        <h2 id="inspector-run-title" class="inspector__title">运行轨迹</h2>
        <UiBadge :tone="runStateTone[runState]" size="sm" :dot="runState === 'running'">
          {{ runStateLabel[runState] }}
        </UiBadge>
      </header>

      <p v-if="runError" class="inspector__error" role="alert">
        <AppIcon name="alert" :size="15" />
        <span>{{ runError }}</span>
      </p>

      <p v-if="steps.length === 0" class="inspector__hint">
        点击「运行模拟」，节点会按拓扑顺序执行，并在这里展示每一步的状态、耗时与输出。
      </p>

      <ol v-else class="trace" aria-live="polite">
        <li
          v-for="(step, index) in steps"
          :key="step.nodeId"
          class="trace__item"
          :class="`trace__item--${step.state}`"
        >
          <span class="trace__index mono">{{ String(index + 1).padStart(2, '0') }}</span>
          <div class="trace__body">
            <div class="trace__head">
              <span class="trace__label">{{ step.label }}</span>
              <UiBadge :tone="stepStateTone[step.state]" size="sm" :dot="step.state === 'running'">
                {{ stepStateLabel[step.state] }}
              </UiBadge>
              <span v-if="step.state === 'success' && step.durationMs > 0" class="trace__duration mono">
                {{ formatDuration(step.durationMs) }}
              </span>
            </div>
            <p class="trace__output">{{ step.output }}</p>
          </div>
        </li>
      </ol>
    </section>

    <section v-if="issues.length > 0" class="inspector__section" aria-labelledby="inspector-issues-title">
      <header class="inspector__head">
        <h2 id="inspector-issues-title" class="inspector__title">画布检查</h2>
        <UiBadge tone="neutral" size="sm">{{ issues.length }}</UiBadge>
      </header>
      <ul class="issues">
        <li
          v-for="(issue, index) in issues"
          :key="`${issue.code}-${issue.nodeId ?? index}`"
          class="issues__item"
        >
          <UiBadge :tone="issueTone[issue.severity]" size="sm">{{ issueLabel[issue.severity] }}</UiBadge>
          <span>{{ issue.message }}</span>
        </li>
      </ul>
    </section>
  </aside>
</template>

<style scoped>
.inspector {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  height: 100%;
  padding: var(--space-4);
  overflow-y: auto;
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg);
}

.inspector__section {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding-bottom: var(--space-4);
  border-bottom: 1px solid var(--color-border-subtle);
}

.inspector__section:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.inspector__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.inspector__title {
  color: var(--color-text-primary);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  letter-spacing: 0.02em;
}

.inspector__form {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.inspector__hint {
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
  line-height: var(--font-line-height-relaxed);
}

.inspector__hint kbd {
  display: inline-block;
  padding: 1px 5px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-sunken);
  font-family: var(--font-family-mono);
  font-size: 10px;
}

.inspector__danger {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  padding-top: var(--space-1);
}

.inspector__danger-hint {
  color: var(--color-text-tertiary);
  font-size: 11px;
}

.inspector__error {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  padding: 8px 10px;
  border: 1px solid var(--color-feedback-danger-border);
  border-radius: var(--radius-md);
  background-color: var(--color-feedback-danger-bg);
  color: var(--color-feedback-danger-text);
  font-size: var(--font-size-xs);
  line-height: var(--font-line-height-normal);
}

/* run trace -------------------------------------------------------- */
.trace {
  display: flex;
  flex-direction: column;
  gap: 10px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.trace__item {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
  gap: var(--space-2);
  padding: 8px 10px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-canvas);
  transition:
    border-color var(--motion-duration-fast) var(--motion-easing-standard),
    opacity var(--motion-duration-normal) var(--motion-easing-standard);
}

.trace__item--running {
  border-color: var(--color-border-brand);
  background-color: color-mix(in srgb, var(--color-bg-brand-subtle) 35%, var(--color-bg-canvas));
}

.trace__item--skipped {
  border-style: dashed;
  opacity: 0.65;
}

.trace__index {
  color: var(--color-text-tertiary);
  font-size: 11px;
  line-height: 20px;
}

.trace__body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.trace__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.trace__label {
  color: var(--color-text-primary);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
}

.trace__duration {
  margin-inline-start: auto;
  color: var(--color-text-tertiary);
  font-size: 11px;
}

.trace__output {
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  line-height: var(--font-line-height-normal);
  overflow-wrap: anywhere;
}

/* issues ----------------------------------------------------------- */
.issues {
  display: flex;
  flex-direction: column;
  gap: 6px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.issues__item {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  line-height: var(--font-line-height-normal);
}
</style>

<script setup lang="ts">
import { computed } from 'vue';
import { Handle, Position } from '@xyflow/vue';
import type { WorkflowNodeData } from '~/lib/workflow';
import { NODE_KIND_META } from '~/lib/workflow';
import type { IconName } from '~/lib/icons';
import AppIcon from './AppIcon.vue';

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    id: string;
    data: WorkflowNodeData;
    selected?: boolean;
    isConnectable?: boolean;
  }>(),
  { selected: false, isConnectable: true },
);

const KIND_ICONS: Record<WorkflowNodeData['kind'], IconName> = {
  trigger: 'play',
  retrieve: 'search',
  llm: 'spark',
  tool: 'terminal',
  condition: 'branch',
  output: 'send',
};

const kind = computed(() => props.data.kind);
const meta = computed(() => NODE_KIND_META[kind.value]);
const icon = computed<IconName>(() => KIND_ICONS[kind.value]);
const config = computed(() => props.data.config);

const summary = computed(() => {
  switch (kind.value) {
    case 'trigger':
      return `输入：${config.value.inputLabel || '用户输入'}`;
    case 'retrieve':
      return `Top-${config.value.topK ?? 3} · ${config.value.query || '未设置查询'}`;
    case 'llm':
      return `${config.value.model || 'forge-mock-1'} · 置信度评估`;
    case 'tool':
      return `${config.value.tool || 'search_docs'}()`;
    case 'condition':
      return `置信度 ≥ ${(config.value.threshold ?? 0.8).toFixed(2)}`;
    default:
      return `格式：${config.value.format || 'markdown'}`;
  }
});

const statusLabel = computed(() => {
  switch (props.data.status) {
    case 'running':
      return '运行中';
    case 'success':
      return '已完成';
    case 'skipped':
      return '已跳过';
    case 'error':
      return '失败';
    default:
      return '待运行';
  }
});
</script>

<template>
  <div
    class="wf-node"
    :class="[`wf-node--${data.status}`, `wf-node--kind-${kind}`, { 'is-selected': selected }]"
    :data-kind="kind"
    :data-status="data.status"
  >
    <Handle type="target" :position="Position.Left" :is-connectable="isConnectable" />

    <div class="wf-node__head">
      <span class="wf-node__icon" aria-hidden="true">
        <AppIcon :name="icon" :size="15" />
      </span>
      <div class="wf-node__titles">
        <span class="wf-node__kind">{{ meta.label }}</span>
        <span class="wf-node__label">{{ data.label }}</span>
      </div>
      <span class="wf-node__state" :title="statusLabel">
        <span v-if="data.status === 'running'" class="wf-node__spinner" aria-hidden="true" />
        <AppIcon v-else-if="data.status === 'success'" name="check" :size="13" />
        <AppIcon v-else-if="data.status === 'error'" name="alert" :size="13" />
        <span v-else-if="data.status === 'skipped'" class="wf-node__skipped-text">跳过</span>
        <span v-else class="wf-node__dot" aria-hidden="true" />
      </span>
    </div>

    <p class="wf-node__summary mono">{{ summary }}</p>

    <div v-if="kind === 'condition'" class="wf-node__branches" aria-hidden="true">
      <span class="wf-node__branch">通过</span>
      <span class="wf-node__branch">需复核</span>
    </div>

    <template v-if="kind === 'condition'">
      <Handle
        id="true"
        type="source"
        :position="Position.Right"
        :is-connectable="isConnectable"
        :style="{ top: '44%' }"
      />
      <Handle
        id="false"
        type="source"
        :position="Position.Right"
        :is-connectable="isConnectable"
        :style="{ top: '76%' }"
      />
    </template>
    <Handle v-else type="source" :position="Position.Right" :is-connectable="isConnectable" />
  </div>
</template>

<style scoped>
.wf-node {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 214px;
  padding: 12px 14px;
  border: 1px solid var(--color-border-default);
  border-radius: var(--radius-lg);
  background-color: var(--color-bg-raised);
  box-shadow: var(--shadow-md);
  color: var(--color-text-primary);
  transition:
    border-color var(--motion-duration-fast) var(--motion-easing-standard),
    box-shadow var(--motion-duration-fast) var(--motion-easing-standard),
    opacity var(--motion-duration-normal) var(--motion-easing-standard);
}

.wf-node.is-selected {
  border-color: var(--color-border-brand);
  box-shadow:
    0 0 0 3px color-mix(in srgb, var(--focus-ring) 26%, transparent),
    var(--shadow-md);
}

.wf-node__head {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.wf-node__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-sunken);
  color: var(--color-text-brand);
}

.wf-node__titles {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1 1 auto;
}

.wf-node__kind {
  color: var(--color-text-tertiary);
  font-size: 10px;
  font-weight: var(--font-weight-medium);
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.wf-node__label {
  overflow: hidden;
  color: var(--color-text-primary);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  line-height: var(--font-line-height-snug);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wf-node__state {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  flex: 0 0 auto;
  color: var(--color-text-tertiary);
}

.wf-node__dot {
  width: 7px;
  height: 7px;
  border-radius: var(--radius-full);
  background-color: var(--color-border-strong);
}

.wf-node__skipped-text {
  color: var(--color-text-tertiary);
  font-size: 10px;
}

.wf-node__spinner {
  width: 13px;
  height: 13px;
  border: 2px solid var(--color-border-brand);
  border-top-color: transparent;
  border-radius: var(--radius-full);
  animation: forge-spin 0.7s linear infinite;
}

.wf-node__summary {
  overflow: hidden;
  color: var(--color-text-tertiary);
  font-size: 11px;
  line-height: var(--font-line-height-snug);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wf-node__branches {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 6px;
  border-top: 1px dashed var(--color-border-subtle);
  color: var(--color-text-tertiary);
  font-size: 10px;
}

/* kind accents (single accent colour + neutral tints) */
.wf-node--kind-condition .wf-node__icon {
  color: var(--color-text-warning);
}

.wf-node--kind-output .wf-node__icon {
  color: var(--color-text-success);
}

/* runtime states */
.wf-node--running {
  border-color: var(--color-border-brand);
  box-shadow:
    0 0 0 4px color-mix(in srgb, var(--focus-ring) 22%, transparent),
    var(--shadow-md);
}

.wf-node--running .wf-node__state {
  color: var(--color-text-brand);
}

.wf-node--success {
  border-color: var(--color-feedback-success-border);
}

.wf-node--success .wf-node__state {
  color: var(--color-text-success);
}

.wf-node--error {
  border-color: var(--color-border-danger);
}

.wf-node--skipped {
  border-style: dashed;
  border-color: var(--color-border-default);
  opacity: 0.58;
  box-shadow: none;
}
</style>

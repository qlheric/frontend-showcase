<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { UiBadge } from '@showcase/ui-vue';
import type { ToolCall } from '#shared/chat';
import { TOOL_LABELS } from '#shared/chat';
import AppIcon from './AppIcon.vue';
import { formatDuration } from '~/lib/format';

const props = withDefaults(defineProps<{ call: ToolCall; defaultOpen?: boolean }>(), {
  defaultOpen: false,
});

const open = ref(props.defaultOpen);
const panelId = useId();

watch(
  () => props.call.status,
  (status) => {
    if (status === 'error') open.value = true;
  },
);

const label = computed(() => TOOL_LABELS[props.call.name] ?? props.call.name);

const tone = computed(() => {
  if (props.call.status === 'success') return 'success' as const;
  if (props.call.status === 'error') return 'danger' as const;
  return 'brand' as const;
});

const statusText = computed(() => {
  if (props.call.status === 'success') return '已完成';
  if (props.call.status === 'error') return '失败';
  return '运行中';
});

const summary = computed(() => {
  const entries = Object.entries(props.call.arguments);
  if (entries.length === 0) return '无参数';
  return entries
    .slice(0, 2)
    .map(([key, value]) => {
      const rendered = typeof value === 'string' ? value : JSON.stringify(value);
      const short = rendered.length > 26 ? `${rendered.slice(0, 26)}…` : rendered;
      return `${key}: ${short}`;
    })
    .join(' · ');
});

const argsJson = computed(() => {
  try {
    return JSON.stringify(props.call.arguments, null, 2);
  } catch {
    return String(props.call.arguments);
  }
});

const duration = computed(() => formatDuration(props.call.durationMs));
</script>

<template>
  <div class="tool-call" :class="`tool-call--${call.status}`" :data-status="call.status">
    <button
      type="button"
      class="tool-call__toggle"
      :aria-expanded="open"
      :aria-controls="panelId"
      @click="open = !open"
    >
      <AppIcon name="chevron" :size="14" class="tool-call__chevron" :class="{ 'is-open': open }" />
      <span class="tool-call__badge-icon" aria-hidden="true">
        <AppIcon name="terminal" :size="14" />
      </span>
      <span class="tool-call__name mono">{{ call.name }}</span>
      <span class="tool-call__label">{{ label }}</span>
      <span class="tool-call__summary mono">{{ summary }}</span>
      <span class="tool-call__meta">
        <span v-if="duration" class="tool-call__duration mono">{{ duration }}</span>
        <UiBadge :tone="tone" size="sm" dot>{{ statusText }}</UiBadge>
      </span>
    </button>

    <div v-show="open" :id="panelId" class="tool-call__panel">
      <div class="tool-call__block">
        <p class="tool-call__label-text">参数</p>
        <pre class="tool-call__code mono"><code>{{ argsJson }}</code></pre>
      </div>
      <div v-if="call.result" class="tool-call__block">
        <p class="tool-call__label-text">结果</p>
        <pre class="tool-call__code mono"><code>{{ call.result }}</code></pre>
      </div>
      <p v-else-if="call.status === 'running'" class="tool-call__pending">
        <span class="tool-call__spinner" aria-hidden="true" />
        等待工具返回…
      </p>
    </div>
  </div>
</template>

<style scoped>
.tool-call {
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
  overflow: hidden;
  transition: border-color var(--motion-duration-fast) var(--motion-easing-standard);
}

.tool-call--running {
  border-color: var(--color-border-brand);
}

.tool-call--error {
  border-color: var(--color-border-danger);
}

.tool-call__toggle {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  min-height: 38px;
  padding: 6px 10px;
  border: 0;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  text-align: left;
  cursor: pointer;
  transition: background-color var(--motion-duration-fast) var(--motion-easing-standard);
}

.tool-call__toggle:hover {
  background-color: var(--color-action-ghost-bg-hover);
}

.tool-call__toggle:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: calc(var(--focus-offset) * -1);
}

.tool-call__chevron {
  color: var(--color-text-tertiary);
  transition: transform var(--motion-duration-fast) var(--motion-easing-standard);
}

.tool-call__chevron.is-open {
  transform: rotate(90deg);
}

.tool-call__badge-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-brand-subtle);
  color: var(--color-text-brand);
}

.tool-call__name {
  color: var(--color-text-primary);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
}

.tool-call__label {
  display: none;
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
  white-space: nowrap;
}

.tool-call__summary {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool-call__meta {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  flex: 0 0 auto;
}

.tool-call__duration {
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
  white-space: nowrap;
}

.tool-call__panel {
  display: grid;
  gap: var(--space-3);
  padding: 10px 12px 12px;
  border-top: 1px solid var(--color-border-subtle);
  background-color: var(--color-bg-sunken);
}

.tool-call__block {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.tool-call__label-text {
  color: var(--color-text-tertiary);
  font-size: 11px;
  font-weight: var(--font-weight-medium);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.tool-call__code {
  margin: 0;
  max-height: 180px;
  padding: 8px 10px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-surface);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  line-height: var(--font-line-height-normal);
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.tool-call__pending {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
}

.tool-call__spinner {
  width: 12px;
  height: 12px;
  border: 2px solid var(--color-border-brand);
  border-top-color: transparent;
  border-radius: var(--radius-full);
  animation: forge-spin 0.7s linear infinite;
}

@media (min-width: 560px) {
  .tool-call__label {
    display: inline;
  }
}
</style>

<script setup lang="ts">
import { computed } from 'vue';
import type { MessageStatus, ToolCall } from '#shared/chat';
import { TOOL_LABELS } from '#shared/chat';
import { formatDuration } from '~/lib/format';

const props = withDefaults(
  defineProps<{
    toolCalls: ToolCall[];
    status: MessageStatus;
    contentLength?: number;
  }>(),
  { contentLength: 0 },
);

type StepState = 'running' | 'success' | 'error' | 'stopped';

interface TimelineStep {
  key: string;
  label: string;
  detail: string;
  state: StepState;
}

const steps = computed<TimelineStep[]>(() => {
  const list: TimelineStep[] = props.toolCalls.map((call) => ({
    key: call.id,
    label: TOOL_LABELS[call.name] ?? call.name,
    detail: call.durationMs !== undefined ? formatDuration(call.durationMs) : '',
    state: call.status === 'running' ? 'running' : call.status === 'error' ? 'error' : 'success',
  }));

  const answerState: StepState =
    props.status === 'streaming'
      ? 'running'
      : props.status === 'error'
        ? 'error'
        : props.status === 'stopped'
          ? 'stopped'
          : 'success';
  const answerLabel =
    props.status === 'streaming'
      ? '生成回复中'
      : props.status === 'stopped'
        ? '已停止生成'
        : props.status === 'error'
          ? '生成失败'
          : '生成回复';
  list.push({
    key: 'answer',
    label: answerLabel,
    detail: props.contentLength > 0 ? `${props.contentLength} 字` : '',
    state: answerState,
  });
  return list;
});

const stateText: Record<StepState, string> = {
  running: '进行中',
  success: '完成',
  error: '失败',
  stopped: '已停止',
};
</script>

<template>
  <ol class="run-timeline" aria-label="运行轨迹">
    <li
      v-for="step in steps"
      :key="step.key"
      class="run-timeline__item"
      :class="`run-timeline__item--${step.state}`"
      :aria-label="`${step.label}：${stateText[step.state]}${step.detail ? `，${step.detail}` : ''}`"
    >
      <span class="run-timeline__dot" aria-hidden="true" />
      <span class="run-timeline__label">{{ step.label }}</span>
      <span v-if="step.detail" class="run-timeline__detail mono" aria-hidden="true">{{ step.detail }}</span>
    </li>
  </ol>
</template>

<style scoped>
.run-timeline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 0;
  list-style: none;
  margin: 0;
  padding: 0;
}

.run-timeline__item {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px 3px 8px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-full);
  background-color: var(--color-bg-surface);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  line-height: 1.4;
  white-space: nowrap;
}

.run-timeline__item + .run-timeline__item {
  margin-inline-start: 14px;
}

.run-timeline__item + .run-timeline__item::before {
  content: '';
  position: absolute;
  inset-inline-start: -14px;
  top: 50%;
  width: 14px;
  height: 1px;
  background-color: var(--color-border-default);
}

.run-timeline__dot {
  width: 7px;
  height: 7px;
  border-radius: var(--radius-full);
  background-color: var(--color-text-tertiary);
  flex: 0 0 auto;
}

.run-timeline__item--running {
  border-color: var(--color-border-brand);
  color: var(--color-text-primary);
}

.run-timeline__item--running .run-timeline__dot {
  background-color: var(--color-action-primary-bg);
  animation: forge-pulse 1.1s ease-in-out infinite;
}

.run-timeline__item--success .run-timeline__dot {
  background-color: var(--color-solid-success-bg);
}

.run-timeline__item--error {
  border-color: var(--color-border-danger);
  color: var(--color-text-danger);
}

.run-timeline__item--error .run-timeline__dot {
  background-color: var(--color-solid-danger-bg);
}

.run-timeline__item--stopped .run-timeline__dot {
  background-color: var(--color-solid-warning-bg);
}

.run-timeline__detail {
  color: var(--color-text-tertiary);
  font-size: 11px;
}
</style>

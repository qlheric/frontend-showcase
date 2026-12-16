<script setup lang="ts">
import { computed } from 'vue';
import { UiBadge, UiButton } from '@showcase/ui-vue';
import type { ChatMessage as ChatMessageRecord } from '#shared/chat';
import { TOOL_LABELS } from '#shared/chat';
import AppIcon from './AppIcon.vue';
import MarkdownContent from './MarkdownContent.vue';
import RunTimeline from './RunTimeline.vue';
import ToolCallCard from './ToolCallCard.vue';
import { formatClock, formatDuration } from '~/lib/format';

const props = withDefaults(
  defineProps<{
    message: ChatMessageRecord;
    isLast?: boolean;
    busy?: boolean;
  }>(),
  { isLast: false, busy: false },
);

const emit = defineEmits<{ regenerate: [] }>();

const isAssistant = computed(() => props.message.role === 'assistant');
const isStreaming = computed(() => props.message.status === 'streaming');

const statusTone = computed(() => {
  switch (props.message.status) {
    case 'done':
      return 'success' as const;
    case 'error':
      return 'danger' as const;
    case 'stopped':
      return 'warning' as const;
    default:
      return 'brand' as const;
  }
});

const statusLabel = computed(() => {
  switch (props.message.status) {
    case 'done':
      return '完成';
    case 'error':
      return '失败';
    case 'stopped':
      return '已停止';
    default:
      return '生成中';
  }
});

const runningTool = computed(() => props.message.toolCalls.find((call) => call.status === 'running') ?? null);
const runningToolLabel = computed(() =>
  runningTool.value ? (TOOL_LABELS[runningTool.value.name] ?? runningTool.value.name) : '',
);

const showTimeline = computed(
  () => props.message.toolCalls.length > 0 || props.message.status !== 'done',
);

const durationText = computed(() => formatDuration(props.message.durationMs));
const timeText = computed(() => formatClock(props.message.createdAt));
const canRegenerate = computed(() => props.isLast && !props.busy && !isStreaming.value);
</script>

<template>
  <article v-if="!isAssistant" class="msg msg--user" aria-label="用户消息">
    <div class="msg__user-bubble">
      <p class="msg__user-text">{{ message.content }}</p>
    </div>
    <p class="msg__user-meta mono">{{ timeText }}</p>
  </article>

  <article
    v-else
    class="msg msg--assistant"
    :aria-busy="isStreaming"
    :aria-label="`Forge 回复，${statusLabel}`"
  >
    <div class="msg__avatar" aria-hidden="true">
      <AppIcon name="spark" :size="16" />
    </div>

    <div class="msg__body">
      <header class="msg__head">
        <span class="msg__author">Forge</span>
        <UiBadge :tone="statusTone" size="sm" :dot="isStreaming">{{ statusLabel }}</UiBadge>
        <span v-if="message.model" class="msg__model mono">{{ message.model }}</span>
        <span v-if="message.attempt" class="msg__attempt">第 {{ message.attempt + 1 }} 次生成</span>
      </header>

      <section v-if="message.toolCalls.length > 0" class="msg__tools" aria-label="工具调用">
        <p class="msg__section-label">
          工具调用
          <span class="msg__count mono">{{ message.toolCalls.length }}</span>
        </p>
        <div class="msg__tool-list">
          <ToolCallCard v-for="call in message.toolCalls" :key="call.id" :call="call" />
        </div>
      </section>

      <div v-if="message.content" class="msg__content">
        <MarkdownContent :source="message.content" :streaming="isStreaming" />
        <span v-if="isStreaming" class="msg__caret" aria-hidden="true" />
      </div>

      <p v-else-if="isStreaming" class="msg__thinking" role="status">
        <span class="msg__thinking-dots" aria-hidden="true">
          <span /><span /><span />
        </span>
        <span v-if="runningTool">{{ runningToolLabel }}中…</span>
        <span v-else>正在思考…</span>
      </p>

      <p v-if="message.status === 'error' && message.error" class="msg__error" role="alert">
        <AppIcon name="alert" :size="15" />
        <span>生成失败：{{ message.error }}</span>
      </p>
      <p v-else-if="message.status === 'stopped'" class="msg__stopped">
        <AppIcon name="stop" :size="13" />
        <span>已停止生成，保留已输出的内容。</span>
      </p>

      <RunTimeline
        v-if="showTimeline"
        :tool-calls="message.toolCalls"
        :status="message.status"
        :content-length="message.content.length"
      />

      <footer class="msg__foot">
        <span class="msg__meta mono">
          <template v-if="message.usage">{{ message.usage.completionTokens }} tokens</template>
          <template v-if="durationText"> · {{ durationText }}</template>
          <template v-if="message.seed !== undefined"> · seed {{ message.seed }}</template>
          <template v-if="!isStreaming"> · {{ timeText }}</template>
        </span>
        <UiButton
          v-if="canRegenerate"
          variant="ghost"
          size="sm"
          aria-label="重新生成这条回复"
          @click="emit('regenerate')"
        >
          <template #icon><AppIcon name="refresh" :size="14" /></template>
          重新生成
        </UiButton>
      </footer>
    </div>
  </article>
</template>

<style scoped>
.msg {
  animation: forge-rise var(--motion-duration-slow) var(--motion-easing-decelerate);
}

/* user ------------------------------------------------------------- */
.msg--user {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  padding-inline-start: clamp(0px, 12%, 120px);
}

.msg__user-bubble {
  max-width: 100%;
  padding: 10px 14px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg) var(--radius-lg) var(--radius-sm) var(--radius-lg);
  background-color: var(--color-bg-raised);
  color: var(--color-text-primary);
  font-size: var(--font-size-md);
  line-height: var(--font-line-height-normal);
}

.msg__user-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.msg__user-meta {
  color: var(--color-text-tertiary);
  font-size: 11px;
}

/* assistant -------------------------------------------------------- */
.msg--assistant {
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr);
  gap: var(--space-3);
}

.msg__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: 1px solid var(--color-border-brand);
  border-radius: var(--radius-md);
  background: linear-gradient(
    145deg,
    color-mix(in srgb, var(--color-action-primary-bg) 28%, var(--color-bg-surface)),
    var(--color-bg-surface)
  );
  color: var(--color-text-brand);
}

.msg__body {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  padding-bottom: var(--space-4);
  border-bottom: 1px solid var(--color-border-subtle);
}

.msg__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  min-height: 30px;
}

.msg__author {
  color: var(--color-text-primary);
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-semibold);
}

.msg__model {
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
}

.msg__attempt {
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
}

.msg__section-label {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-2);
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  letter-spacing: 0.04em;
}

.msg__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding-inline: 5px;
  border-radius: var(--radius-full);
  background-color: var(--color-bg-brand-subtle);
  color: var(--color-text-brand);
  font-size: 11px;
}

.msg__tool-list {
  display: grid;
  gap: 6px;
}

.msg__content {
  position: relative;
  min-width: 0;
}

.msg__caret {
  display: inline-block;
  width: 7px;
  height: 15px;
  margin-inline-start: 3px;
  border-radius: 1px;
  background-color: var(--color-action-primary-bg);
  vertical-align: text-bottom;
  animation: forge-caret 0.9s steps(1) infinite;
}

.msg__thinking {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-text-tertiary);
  font-size: var(--font-size-sm);
}

.msg__thinking-dots {
  display: inline-flex;
  gap: 3px;
}

.msg__thinking-dots span {
  width: 5px;
  height: 5px;
  border-radius: var(--radius-full);
  background-color: var(--color-text-brand);
  animation: forge-pulse 1.1s ease-in-out infinite;
}

.msg__thinking-dots span:nth-child(2) {
  animation-delay: 0.16s;
}

.msg__thinking-dots span:nth-child(3) {
  animation-delay: 0.32s;
}

.msg__error {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  padding: 9px 12px;
  border: 1px solid var(--color-feedback-danger-border);
  border-radius: var(--radius-md);
  background-color: var(--color-feedback-danger-bg);
  color: var(--color-feedback-danger-text);
  font-size: var(--font-size-sm);
}

.msg__stopped {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--color-text-warning);
  font-size: var(--font-size-xs);
}

.msg__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  min-height: 28px;
}

.msg__meta {
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
}
</style>

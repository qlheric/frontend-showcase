<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { UiButton } from '@showcase/ui-vue';
import AppIcon from './AppIcon.vue';

const props = withDefaults(defineProps<{ streaming?: boolean; disabled?: boolean }>(), {
  streaming: false,
  disabled: false,
});

const emit = defineEmits<{
  send: [text: string];
  stop: [];
}>();

const draft = ref('');
const textareaRef = ref<HTMLTextAreaElement | null>(null);
const canSend = computed(() => draft.value.trim().length > 0 && !props.streaming && !props.disabled);

function resize() {
  const el = textareaRef.value;
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
}

watch(draft, () => {
  void nextTick(resize);
});

function submit() {
  const value = draft.value.trim();
  if (!value || props.streaming || props.disabled) return;
  emit('send', value);
  draft.value = '';
  void nextTick(resize);
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    submit();
  }
}

function focus() {
  textareaRef.value?.focus();
}

defineExpose({ focus });
</script>

<template>
  <form class="composer" @submit.prevent="submit">
    <div class="composer__box" :class="{ 'is-streaming': streaming }">
      <label class="sr-only" for="chat-composer-input">输入消息</label>
      <textarea
        id="chat-composer-input"
        ref="textareaRef"
        v-model="draft"
        class="composer__input"
        rows="1"
        placeholder="描述你的任务，例如「设计一个工单分流工作流」…"
        :disabled="disabled"
        :aria-describedby="'chat-composer-hint'"
        @keydown="onKeydown"
      />
      <div class="composer__actions">
        <UiButton
          v-if="streaming"
          variant="secondary"
          size="sm"
          aria-label="停止生成"
          @click="emit('stop')"
        >
          <template #icon><AppIcon name="stop" :size="13" /></template>
          停止
        </UiButton>
        <UiButton
          v-else
          type="submit"
          variant="primary"
          size="sm"
          :disabled="!canSend"
          aria-label="发送消息"
        >
          <template #icon><AppIcon name="send" :size="14" /></template>
          发送
        </UiButton>
      </div>
    </div>
    <p id="chat-composer-hint" class="composer__hint">
      <span><kbd>Enter</kbd> 发送 · <kbd>Shift</kbd> + <kbd>Enter</kbd> 换行</span>
      <span class="composer__hint-note">Mock LLM · 确定性输出 · 无外部请求</span>
    </p>
  </form>
</template>

<style scoped>
.composer {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.composer__box {
  display: flex;
  align-items: flex-end;
  gap: var(--space-2);
  padding: 8px 8px 8px 14px;
  border: 1px solid var(--input-border);
  border-radius: var(--radius-lg);
  background-color: var(--color-bg-surface);
  box-shadow: var(--shadow-sm);
  transition:
    border-color var(--motion-duration-fast) var(--motion-easing-standard),
    box-shadow var(--motion-duration-fast) var(--motion-easing-standard);
}

.composer__box:focus-within {
  border-color: var(--input-border-focus);
  box-shadow: 0 0 0 var(--focus-width) color-mix(in srgb, var(--focus-ring) 28%, transparent);
}

.composer__box.is-streaming {
  border-color: var(--color-border-brand);
}

.composer__input {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 34px;
  max-height: 180px;
  padding: 7px 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--color-text-primary);
  font-size: var(--font-size-md);
  line-height: var(--font-line-height-normal);
  resize: none;
}

.composer__input::placeholder {
  color: var(--input-placeholder);
}

.composer__actions {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
}

.composer__hint {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 12px;
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
}

.composer__hint kbd {
  display: inline-block;
  padding: 1px 5px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-sunken);
  font-family: var(--font-family-mono);
  font-size: 10px;
}

.composer__hint-note {
  color: var(--color-text-tertiary);
}
</style>

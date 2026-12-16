<script setup lang="ts">
import { UiButton } from '@showcase/ui-vue';
import type { Conversation } from '#shared/chat';
import AppIcon from './AppIcon.vue';
import { formatRelativeTime } from '~/lib/format';

withDefaults(
  defineProps<{
    conversations: Conversation[];
    activeId: string | null;
    open?: boolean;
    streaming?: boolean;
  }>(),
  { open: false, streaming: false },
);

const emit = defineEmits<{
  new: [];
  select: [id: string];
  delete: [id: string];
  close: [];
}>();

function messageCount(conversation: Conversation): number {
  return conversation.messages.filter((message) => message.role === 'user').length;
}
</script>

<template>
  <aside class="sidebar" :class="{ 'is-open': open }" aria-label="会话列表">
    <div class="sidebar__head">
      <div class="sidebar__title-row">
        <h2 class="sidebar__title">会话</h2>
        <button type="button" class="sidebar__close" aria-label="关闭会话列表" @click="emit('close')">
          <AppIcon name="x" :size="16" />
        </button>
      </div>
      <UiButton variant="secondary" size="sm" block :disabled="streaming" @click="emit('new')">
        <template #icon><AppIcon name="plus" :size="14" /></template>
        新建对话
      </UiButton>
    </div>

    <nav class="sidebar__nav" aria-label="历史会话">
      <p v-if="conversations.length === 0" class="sidebar__empty">
        还没有对话。<br />点击「新建对话」或直接在右侧输入问题。
      </p>
      <ul v-else class="sidebar__list">
        <li v-for="conversation in conversations" :key="conversation.id" class="sidebar__item">
          <button
            type="button"
            class="sidebar__link"
            :class="{ 'is-active': conversation.id === activeId }"
            :aria-current="conversation.id === activeId ? 'page' : undefined"
            @click="emit('select', conversation.id)"
          >
            <span class="sidebar__item-title">{{ conversation.title }}</span>
            <span class="sidebar__item-meta">
              <AppIcon name="chat" :size="11" />
              {{ messageCount(conversation) }} 轮 · {{ formatRelativeTime(conversation.updatedAt) }}
            </span>
          </button>
          <button
            type="button"
            class="sidebar__delete"
            :aria-label="`删除会话「${conversation.title}」`"
            :title="`删除会话「${conversation.title}」`"
            @click="emit('delete', conversation.id)"
          >
            <AppIcon name="trash" :size="14" />
          </button>
        </li>
      </ul>
    </nav>

    <footer class="sidebar__foot">
      <p class="sidebar__note">
        会话保存在浏览器本地存储中；服务端不保存任何对话内容。
      </p>
    </footer>
  </aside>
</template>

<style scoped>
.sidebar {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 0;
  background-color: var(--color-bg-surface);
  border-inline-end: 1px solid var(--color-border-subtle);
}

.sidebar__head {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  border-bottom: 1px solid var(--color-border-subtle);
}

.sidebar__title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.sidebar__title {
  color: var(--color-text-primary);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  letter-spacing: 0.04em;
}

.sidebar__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-text-secondary);
  cursor: pointer;
}

.sidebar__nav {
  flex: 1 1 auto;
  min-height: 0;
  padding: var(--space-3);
  overflow-y: auto;
}

.sidebar__empty {
  padding: var(--space-4) var(--space-2);
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
  line-height: var(--font-line-height-relaxed);
}

.sidebar__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.sidebar__item {
  position: relative;
  display: flex;
  align-items: stretch;
  border-radius: var(--radius-md);
}

.sidebar__link {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  padding: 8px 36px 8px 10px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text-secondary);
  text-align: left;
  cursor: pointer;
  transition:
    background-color var(--motion-duration-fast) var(--motion-easing-standard),
    border-color var(--motion-duration-fast) var(--motion-easing-standard),
    color var(--motion-duration-fast) var(--motion-easing-standard);
}

.sidebar__link:hover {
  background-color: var(--color-action-ghost-bg-hover);
  color: var(--color-text-primary);
}

.sidebar__link.is-active {
  border-color: var(--color-border-brand);
  background-color: color-mix(in srgb, var(--color-bg-brand-subtle) 55%, transparent);
  color: var(--color-text-primary);
}

.sidebar__link:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: -2px;
}

.sidebar__item-title {
  overflow: hidden;
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sidebar__item-meta {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--color-text-tertiary);
  font-size: 11px;
  white-space: nowrap;
}

.sidebar__delete {
  position: absolute;
  top: 50%;
  right: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-text-tertiary);
  cursor: pointer;
  transform: translateY(-50%);
  transition:
    background-color var(--motion-duration-fast) var(--motion-easing-standard),
    color var(--motion-duration-fast) var(--motion-easing-standard);
}

.sidebar__delete:hover {
  background-color: var(--color-feedback-danger-bg);
  color: var(--color-text-danger);
}

.sidebar__delete:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: 1px;
}

.sidebar__foot {
  padding: var(--space-3) var(--space-4);
  border-top: 1px solid var(--color-border-subtle);
}

.sidebar__note {
  color: var(--color-text-tertiary);
  font-size: 11px;
  line-height: var(--font-line-height-normal);
}

@media (min-width: 960px) {
  .sidebar__close {
    display: none;
  }
}
</style>

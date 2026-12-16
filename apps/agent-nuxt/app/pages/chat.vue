<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { addToast } from '@showcase/ui-vue';
import type { ChatStreamMeta } from '#shared/chat';
import AppIcon from '~/components/AppIcon.vue';
import ChatComposer from '~/components/ChatComposer.vue';
import ChatMessage from '~/components/ChatMessage.vue';
import ChatSidebar from '~/components/ChatSidebar.vue';
import type { IconName } from '~/lib/icons';
import { useChatStore } from '~/stores/chat';

useSeoMeta({
  title: '对话工作台 · Forge',
  description:
    'Forge 对话工作台：Nitro BFF 以 SSE 流式推送回复，工具调用可展开查看参数、状态与结果，支持停止与重新生成。',
  ogTitle: '对话工作台 · Forge',
  ogDescription: 'SSE 流式对话、工具调用可视化与运行轨迹。',
  ogType: 'website',
});

const { data: meta } = await useFetch<ChatStreamMeta>('/api/chat/config');

const chat = useChatStore();
const sidebarOpen = ref(false);
const pinned = ref(true);
const threadRef = ref<HTMLElement | null>(null);
const composerRef = ref<InstanceType<typeof ChatComposer> | null>(null);

interface Suggestion {
  icon: IconName;
  title: string;
  prompt: string;
}

const suggestions: Suggestion[] = [
  {
    icon: 'workflow',
    title: '设计一个工单分流工作流',
    prompt: '帮我设计一个工单分流工作流：先检索知识库，再由 LLM 生成草稿并给出置信度，低于阈值的转人工复核。',
  },
  {
    icon: 'terminal',
    title: '排查 SSE 解析的边界问题',
    prompt: '帮我审查一段流式 SSE 解析代码，重点看跨 chunk 的事件分隔与 CRLF 兼容。',
  },
  {
    icon: 'search',
    title: '总结流式对话的协议设计要点',
    prompt: '总结一下事件化 SSE 协议在流式对话里的优点和风险。',
  },
  {
    icon: 'spark',
    title: '给工作台写三条上手指南',
    prompt: '我刚接触这个 Agent 工作台，给我三条最实用的上手建议。',
  },
];

const providerLabel = computed(() => {
  if (!meta.value) return 'mock';
  return meta.value.provider === 'mock' ? 'Mock · 确定性' : 'OpenAI 兼容 · 流式';
});

const providerTitle = computed(() =>
  meta.value
    ? `当前模型：${meta.value.model}（${meta.value.provider}）`
    : '正在读取模型配置',
);

const activeMessages = computed(() => chat.activeConversation?.messages ?? []);
const isEmpty = computed(() => activeMessages.value.length === 0);

onMounted(() => {
  chat.hydrate();
});

function onThreadScroll() {
  const el = threadRef.value;
  if (!el) return;
  pinned.value = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
}

function scrollToBottom(force = false) {
  const el = threadRef.value;
  if (!el) return;
  if (!force && !pinned.value) return;
  void nextTick(() => {
    const target = threadRef.value;
    if (target) target.scrollTop = target.scrollHeight;
  });
}

watch(
  () => {
    const last = activeMessages.value[activeMessages.value.length - 1];
    return [
      chat.activeId,
      activeMessages.value.length,
      last?.content.length ?? 0,
      last?.toolCalls.length ?? 0,
      last?.status,
    ] as const;
  },
  () => scrollToBottom(),
  { flush: 'post' },
);

watch(
  () => chat.isStreaming,
  (streaming) => {
    if (streaming) {
      pinned.value = true;
      scrollToBottom(true);
    }
  },
);

function handleSend(text: string) {
  pinned.value = true;
  scrollToBottom(true);
  void chat.sendMessage(text);
}

function handleNew() {
  if (chat.isStreaming) return;
  chat.createConversation();
  sidebarOpen.value = false;
  void nextTick(() => composerRef.value?.focus());
}

function handleSelect(id: string) {
  chat.selectConversation(id);
  sidebarOpen.value = false;
  pinned.value = true;
  scrollToBottom(true);
}

function handleDelete(id: string) {
  const target = chat.conversations.find((conversation) => conversation.id === id);
  chat.deleteConversation(id);
  if (target) {
    addToast({
      title: '会话已删除',
      description: `「${target.title}」已从本地列表中移除。`,
      tone: 'info',
      duration: 2400,
    });
  }
}
</script>

<template>
  <div class="chat-page">
    <div class="chat-shell">
      <button
        v-if="sidebarOpen"
        type="button"
        class="chat-backdrop"
        aria-label="关闭会话列表"
        @click="sidebarOpen = false"
      />

      <ChatSidebar
        class="chat-shell__sidebar"
        :class="{ 'is-open': sidebarOpen }"
        :conversations="chat.conversations"
        :active-id="chat.activeId"
        :open="sidebarOpen"
        :streaming="chat.isStreaming"
        @new="handleNew"
        @select="handleSelect"
        @delete="handleDelete"
        @close="sidebarOpen = false"
      />

      <section class="chat-main" aria-label="对话工作区">
        <header class="chat-topbar">
          <div class="chat-topbar__left">
            <button
              type="button"
              class="chat-topbar__menu"
              aria-label="打开会话列表"
              :aria-expanded="sidebarOpen"
              @click="sidebarOpen = true"
            >
              <AppIcon name="menu" :size="18" />
            </button>
            <div class="chat-topbar__titles">
              <h1 class="chat-topbar__title">{{ chat.activeConversation?.title ?? '新对话' }}</h1>
              <p class="chat-topbar__sub">
                {{ chat.activeConversation ? `${activeMessages.length} 条消息` : '尚未开始 · 在下方输入问题' }}
              </p>
            </div>
          </div>

          <div class="chat-topbar__meta">
            <span class="chat-topbar__badge" :title="providerTitle">
              <span
                class="chat-topbar__dot"
                :class="{ 'is-live': chat.isStreaming }"
                aria-hidden="true"
              />
              <span class="mono">{{ meta?.model ?? 'forge-mock-1' }}</span>
              <span class="chat-topbar__sep" aria-hidden="true">·</span>
              <span>{{ providerLabel }}</span>
            </span>
          </div>
        </header>

        <div
          ref="threadRef"
          class="chat-thread"
          role="log"
          aria-live="polite"
          aria-label="对话消息"
          @scroll.passive="onThreadScroll"
        >
          <div v-if="isEmpty" class="chat-empty">
            <span class="chat-empty__mark" aria-hidden="true">
              <AppIcon name="spark" :size="22" />
            </span>
            <h2 class="chat-empty__title">今天想让 Forge 做什么？</h2>
            <p class="chat-empty__text">
              选一个示例开始，或直接在下方输入问题。所有回复都由确定性的 Mock LLM 生成，不会发起任何外部请求。
            </p>
            <ul class="chat-empty__grid" aria-label="示例问题">
              <li v-for="item in suggestions" :key="item.title">
                <button type="button" class="suggestion" @click="handleSend(item.prompt)">
                  <span class="suggestion__icon" aria-hidden="true">
                    <AppIcon :name="item.icon" :size="15" />
                  </span>
                  <span class="suggestion__body">
                    <span class="suggestion__title">{{ item.title }}</span>
                    <span class="suggestion__prompt">{{ item.prompt }}</span>
                  </span>
                  <AppIcon name="arrow-right" :size="14" class="suggestion__arrow" />
                </button>
              </li>
            </ul>
          </div>

          <div v-else class="chat-thread__list">
            <ChatMessage
              v-for="(message, index) in activeMessages"
              :key="message.id"
              :message="message"
              :is-last="index === activeMessages.length - 1"
              :busy="chat.isStreaming"
              @regenerate="chat.regenerate()"
            />
          </div>
        </div>

        <div class="chat-dock">
          <ChatComposer
            ref="composerRef"
            :streaming="chat.isStreaming"
            @send="handleSend"
            @stop="chat.stop()"
          />
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.chat-page {
  height: calc(100dvh - var(--layout-header-height));
  min-height: 420px;
  overflow: hidden;
  background:
    radial-gradient(52% 58% at 76% 0%, color-mix(in srgb, var(--color-action-primary-bg) 14%, transparent), transparent 72%),
    radial-gradient(46% 52% at 14% 92%, color-mix(in srgb, var(--forge-cyan, #22d3ee) 11%, transparent), transparent 72%),
    var(--color-bg-canvas);
}

.chat-shell {
  position: relative;
  display: flex;
  width: 100%;
  max-width: var(--layout-content-max-width);
  height: 100%;
  margin-inline: auto;
}

.chat-backdrop {
  display: none;
}

.chat-shell__sidebar {
  flex: 0 0 280px;
  border-inline-end: 1px solid var(--color-border-subtle);
}

.chat-main {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.chat-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  min-height: 56px;
  padding: var(--space-2) var(--space-5);
  border-bottom: 1px solid var(--color-border-subtle);
  background-color: color-mix(in srgb, var(--color-bg-surface) 55%, transparent);
}

.chat-topbar__left {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
}

.chat-topbar__menu {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
  color: var(--color-text-secondary);
  cursor: pointer;
}

.chat-topbar__menu:hover {
  color: var(--color-text-primary);
  background-color: var(--color-action-ghost-bg-hover);
}

.chat-topbar__titles {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.chat-topbar__title {
  overflow: hidden;
  color: var(--color-text-primary);
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-semibold);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-topbar__sub {
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
}

.chat-topbar__meta {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
}

.chat-topbar__badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding-inline: 10px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-full);
  background-color: var(--color-bg-surface);
  color: var(--color-text-secondary);
  font-size: 11px;
  white-space: nowrap;
}

.chat-topbar__dot {
  width: 6px;
  height: 6px;
  border-radius: var(--radius-full);
  background-color: var(--color-solid-success-bg);
}

.chat-topbar__dot.is-live {
  background-color: var(--color-action-primary-bg);
  animation: forge-pulse 1s ease-in-out infinite;
}

.chat-topbar__sep {
  color: var(--color-text-tertiary);
}

/* thread ----------------------------------------------------------- */
.chat-thread {
  flex: 1 1 auto;
  min-height: 0;
  padding: var(--space-6) var(--space-5) var(--space-6);
  overflow-y: auto;
  scroll-behavior: smooth;
  scroll-padding-top: var(--space-6);
}

.chat-thread__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  width: 100%;
  max-width: 820px;
  margin-inline: auto;
}

/* empty state ------------------------------------------------------ */
.chat-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  max-width: 760px;
  margin: clamp(12px, 6vh, 64px) auto 0;
  text-align: center;
}

.chat-empty__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border: 1px solid var(--color-border-brand);
  border-radius: var(--radius-xl);
  background: linear-gradient(
    145deg,
    color-mix(in srgb, var(--color-action-primary-bg) 30%, var(--color-bg-surface)),
    var(--color-bg-surface)
  );
  color: var(--color-text-brand);
  box-shadow: 0 0 28px color-mix(in srgb, var(--color-action-primary-bg) 26%, transparent);
}

.chat-empty__title {
  color: var(--color-text-primary);
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.02em;
}

.chat-empty__text {
  max-width: 56ch;
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  line-height: var(--font-line-height-relaxed);
}

.chat-empty__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
  width: 100%;
  margin-top: var(--space-4);
  list-style: none;
  padding: 0;
  text-align: left;
}

.suggestion {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  width: 100%;
  height: 100%;
  padding: 13px 14px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg);
  background-color: var(--color-bg-surface);
  color: var(--color-text-primary);
  text-align: left;
  cursor: pointer;
  transition:
    border-color var(--motion-duration-fast) var(--motion-easing-standard),
    background-color var(--motion-duration-fast) var(--motion-easing-standard),
    transform var(--motion-duration-fast) var(--motion-easing-standard);
}

.suggestion:hover {
  border-color: var(--color-border-brand);
  background-color: var(--color-bg-raised);
  transform: translateY(-1px);
}

.suggestion:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.suggestion__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  border-radius: var(--radius-md);
  background-color: var(--color-bg-brand-subtle);
  color: var(--color-text-brand);
}

.suggestion__body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1 1 auto;
  min-width: 0;
}

.suggestion__title {
  color: var(--color-text-primary);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
}

.suggestion__prompt {
  display: -webkit-box;
  overflow: hidden;
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
  line-height: var(--font-line-height-normal);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.suggestion__arrow {
  margin-top: 6px;
  flex: 0 0 auto;
  color: var(--color-text-tertiary);
  transition: transform var(--motion-duration-fast) var(--motion-easing-standard);
}

.suggestion:hover .suggestion__arrow {
  color: var(--color-text-brand);
  transform: translateX(2px);
}

/* dock ------------------------------------------------------------- */
.chat-dock {
  flex: 0 0 auto;
  padding: var(--space-3) var(--space-5) var(--space-4);
  border-top: 1px solid var(--color-border-subtle);
  background-color: color-mix(in srgb, var(--color-bg-surface) 60%, transparent);
  backdrop-filter: blur(10px);
}

.chat-dock > * {
  width: 100%;
  max-width: 820px;
  margin-inline: auto;
}

/* responsive ------------------------------------------------------- */
@media (max-width: 959px) {
  .chat-shell__sidebar {
    position: fixed;
    top: var(--layout-header-height);
    bottom: 0;
    left: 0;
    z-index: 60;
    width: min(84vw, 300px);
    flex-basis: auto;
    transform: translateX(-102%);
    transition: transform var(--motion-duration-normal) var(--motion-easing-emphasized);
    box-shadow: var(--shadow-xl);
  }

  .chat-shell__sidebar.is-open {
    transform: translateX(0);
  }

  .chat-backdrop {
    position: fixed;
    inset: var(--layout-header-height) 0 0 0;
    z-index: 50;
    display: block;
    border: 0;
    background-color: var(--color-bg-overlay);
    cursor: pointer;
  }

  .chat-topbar {
    padding-inline: var(--space-3);
  }

  .chat-topbar__badge {
    display: none;
  }

  .chat-thread {
    padding-inline: var(--space-3);
  }

  .chat-dock {
    padding-inline: var(--space-3);
  }
}

@media (min-width: 960px) {
  .chat-topbar__menu {
    display: none;
  }
}

@media (max-width: 640px) {
  .chat-empty__grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .chat-empty__title {
    font-size: var(--font-size-xl);
  }
}
</style>

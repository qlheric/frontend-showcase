<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { UiToastViewport } from '@showcase/ui-vue';
import AppIcon from '~/components/AppIcon.vue';
import ThemeToggle from '~/components/ThemeToggle.vue';
import { useThemeStore } from '~/stores/theme';

const route = useRoute();
const themeStore = useThemeStore();

const navItems = [
  { to: '/', label: '首页', icon: 'spark' as const },
  { to: '/chat', label: '对话', icon: 'chat' as const },
  { to: '/workflows', label: '工作流', icon: 'workflow' as const },
];

onMounted(() => {
  themeStore.hydrate();
});

function isActive(path: string): boolean {
  return path === '/' ? route.path === '/' : route.path.startsWith(path);
}

// Workbench pages own the full viewport height and scroll internally.
const showFooter = computed(() => !route.path.startsWith('/chat') && !route.path.startsWith('/workflows'));
</script>

<template>
  <div class="shell">
    <a class="skip-link" href="#main-content">跳到主要内容</a>

    <header class="shell__header">
      <div class="shell__header-inner">
        <NuxtLink to="/" class="brand" aria-label="Forge · Agent 工作台 首页">
          <span class="brand__mark" aria-hidden="true">
            <AppIcon name="spark" :size="17" :stroke-width="2" />
          </span>
          <span class="brand__name">Forge</span>
          <span class="brand__tag">Agent 工作台</span>
        </NuxtLink>

        <nav class="shell__nav" aria-label="主导航">
          <NuxtLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="shell__nav-link"
            :class="{ 'is-active': isActive(item.to) }"
            :aria-current="isActive(item.to) ? 'page' : undefined"
          >
            <AppIcon :name="item.icon" :size="15" />
            <span>{{ item.label }}</span>
          </NuxtLink>
        </nav>

        <div class="shell__actions">
          <span class="shell__status" title="当前模型提供商">
            <span class="shell__status-dot" aria-hidden="true" />
            <span class="mono">mock</span>
          </span>
          <ThemeToggle />
        </div>
      </div>
    </header>

    <main id="main-content" class="shell__main">
      <slot />
    </main>

    <footer v-if="showFooter" class="shell__footer">
      <div class="shell__footer-inner">
        <div class="shell__footer-brand">
          <span class="brand__mark brand__mark--sm" aria-hidden="true">
            <AppIcon name="spark" :size="13" :stroke-width="2" />
          </span>
          <span>Forge · Agent 工作台</span>
        </div>
        <p class="shell__footer-note">
          Nuxt 4 SSR · Nitro BFF · SSE 流式对话 · 确定性 Mock LLM · 设计令牌驱动
        </p>
        <nav class="shell__footer-nav" aria-label="页脚导航">
          <NuxtLink to="/">首页</NuxtLink>
          <NuxtLink to="/chat">对话</NuxtLink>
          <NuxtLink to="/workflows">工作流</NuxtLink>
        </nav>
      </div>
    </footer>

    <UiToastViewport />
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.skip-link {
  position: absolute;
  top: -60px;
  left: var(--space-4);
  z-index: var(--z-tooltip);
  padding: 8px 14px;
  border-radius: var(--radius-md);
  background-color: var(--color-action-primary-bg);
  color: var(--color-action-primary-text);
  font-size: var(--font-size-sm);
  transition: top var(--motion-duration-fast) var(--motion-easing-standard);
}

.skip-link:focus-visible {
  top: var(--space-3);
  text-decoration: none;
}

.shell__header {
  position: sticky;
  top: 0;
  z-index: var(--z-sticky);
  border-bottom: 1px solid var(--color-border-subtle);
  background-color: color-mix(in srgb, var(--color-bg-canvas) 84%, transparent);
  backdrop-filter: blur(14px);
}

.shell__header-inner {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  width: 100%;
  max-width: var(--layout-content-max-width);
  height: var(--layout-header-height);
  margin-inline: auto;
  padding-inline: var(--layout-page-padding);
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  flex: 0 0 auto;
  color: var(--color-text-primary);
  text-decoration: none;
}

.brand:hover {
  text-decoration: none;
}

.brand__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid var(--color-border-brand);
  border-radius: var(--radius-md);
  background: linear-gradient(
    145deg,
    color-mix(in srgb, var(--color-action-primary-bg) 78%, var(--color-bg-surface)),
    var(--color-bg-raised)
  );
  color: var(--color-text-on-brand);
  box-shadow: 0 0 18px color-mix(in srgb, var(--color-action-primary-bg) 32%, transparent);
}

.brand__mark--sm {
  width: 22px;
  height: 22px;
  border-radius: var(--radius-sm);
}

.brand__name {
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.02em;
}

.brand__tag {
  display: none;
  padding-inline-start: var(--space-2);
  border-inline-start: 1px solid var(--color-border-subtle);
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
  line-height: 1.2;
}

.shell__nav {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-inline: auto;
}

.shell__nav-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding-inline: 11px;
  border-radius: var(--radius-md);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  text-decoration: none;
  transition:
    background-color var(--motion-duration-fast) var(--motion-easing-standard),
    color var(--motion-duration-fast) var(--motion-easing-standard);
}

.shell__nav-link:hover {
  background-color: var(--color-action-ghost-bg-hover);
  color: var(--color-text-primary);
  text-decoration: none;
}

.shell__nav-link.is-active {
  background-color: var(--color-bg-brand-subtle);
  color: var(--color-text-brand);
}

.shell__actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex: 0 0 auto;
}

.shell__status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding-inline: 9px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-full);
  color: var(--color-text-tertiary);
  font-size: 11px;
}

.shell__status-dot {
  width: 6px;
  height: 6px;
  border-radius: var(--radius-full);
  background-color: var(--color-solid-success-bg);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-solid-success-bg) 20%, transparent);
}

.shell__main {
  flex: 1 1 auto;
  min-width: 0;
}

.shell__footer {
  border-top: 1px solid var(--color-border-subtle);
  background-color: var(--color-bg-surface);
}

.shell__footer-inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3) var(--space-6);
  width: 100%;
  max-width: var(--layout-content-max-width);
  margin-inline: auto;
  padding: var(--space-5) var(--layout-page-padding);
}

.shell__footer-brand {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-text-primary);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
}

.shell__footer-note {
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
}

.shell__footer-nav {
  display: inline-flex;
  gap: var(--space-4);
  font-size: var(--font-size-xs);
}

.shell__footer-nav a {
  color: var(--color-text-secondary);
}

.shell__footer-nav a:hover {
  color: var(--color-text-primary);
}

@media (min-width: 720px) {
  .brand__tag {
    display: inline-block;
  }
}

@media (max-width: 520px) {
  .shell__header-inner {
    gap: var(--space-2);
    padding-inline: var(--space-3);
  }

  .shell__nav-link {
    padding-inline: 8px;
  }

  .shell__nav-link span {
    display: none;
  }

  .shell__status {
    display: none;
  }
}
</style>

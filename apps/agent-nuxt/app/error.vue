<script setup lang="ts">
import { computed } from 'vue';
import type { NuxtError } from '#app';
import { UiButton } from '@showcase/ui-vue';
import AppIcon from '~/components/AppIcon.vue';

const props = defineProps<{ error: NuxtError }>();

const statusCode = computed(() => props.error?.statusCode ?? 500);
const title = computed(() => (statusCode.value === 404 ? '页面走丢了' : '页面暂时无法访问'));
const description = computed(() =>
  statusCode.value === 404
    ? '这个地址没有对应的页面，可能是链接写错了，或者页面已经移动。'
    : '服务端渲染时出现了问题。可以返回首页，或稍后再试一次。',
);

function goHome() {
  void clearError({ redirect: '/' });
}

function goBack() {
  void clearError({ redirect: '/chat' });
}
</script>

<template>
  <div class="error-page">
    <div class="error-card">
      <span class="error-card__code mono" aria-hidden="true">{{ statusCode }}</span>
      <span class="error-card__icon" aria-hidden="true"><AppIcon name="alert" :size="22" /></span>
      <h1 class="error-card__title">{{ title }}</h1>
      <p class="error-card__desc">{{ description }}</p>
      <p v-if="error?.message && statusCode !== 404" class="error-card__detail mono">{{ error.message }}</p>
      <div class="error-card__actions">
        <UiButton variant="primary" @click="goHome">
          <template #icon><AppIcon name="arrow-right" :size="15" /></template>
          返回首页
        </UiButton>
        <UiButton variant="secondary" @click="goBack">打开对话工作台</UiButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.error-page {
  display: grid;
  place-items: center;
  min-height: 100vh;
  padding: var(--space-6);
  background:
    radial-gradient(50% 45% at 50% 0%, color-mix(in srgb, var(--color-action-primary-bg) 20%, transparent), transparent 70%),
    var(--color-bg-canvas);
}

.error-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  width: min(100%, 480px);
  padding: var(--space-8);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-xl);
  background-color: var(--color-bg-surface);
  box-shadow: var(--shadow-lg);
  text-align: center;
}

.error-card__code {
  color: var(--color-text-brand);
  font-size: var(--font-size-4xl);
  font-weight: var(--font-weight-bold);
  line-height: 1;
}

.error-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: var(--radius-lg);
  background-color: var(--color-feedback-warning-bg);
  color: var(--color-feedback-warning-text);
}

.error-card__title {
  color: var(--color-text-primary);
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-semibold);
}

.error-card__desc {
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  line-height: var(--font-line-height-relaxed);
}

.error-card__detail {
  max-width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-sunken);
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
  overflow-wrap: anywhere;
}

.error-card__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-3);
  margin-top: var(--space-2);
}
</style>

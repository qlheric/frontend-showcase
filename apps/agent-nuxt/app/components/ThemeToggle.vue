<script setup lang="ts">
import { computed } from 'vue';
import AppIcon from './AppIcon.vue';
import { useThemeStore } from '~/stores/theme';

const themeStore = useThemeStore();
const label = computed(() => (themeStore.isLight ? '切换到深色主题' : '切换到浅色主题'));
</script>

<template>
  <button
    type="button"
    class="theme-toggle"
    :aria-label="label"
    :title="label"
    :aria-pressed="themeStore.isLight"
    @click="themeStore.toggle()"
  >
    <AppIcon :name="themeStore.isLight ? 'moon' : 'sun'" :size="17" />
  </button>
</template>

<style scoped>
.theme-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
  color: var(--color-text-secondary);
  cursor: pointer;
  transition:
    background-color var(--motion-duration-fast) var(--motion-easing-standard),
    color var(--motion-duration-fast) var(--motion-easing-standard),
    border-color var(--motion-duration-fast) var(--motion-easing-standard);
}

.theme-toggle:hover {
  background-color: var(--color-action-ghost-bg-hover);
  border-color: var(--color-border-default);
  color: var(--color-text-primary);
}

.theme-toggle:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}
</style>

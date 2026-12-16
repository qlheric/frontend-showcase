<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    title?: string;
    subtitle?: string;
    padding?: 'none' | 'sm' | 'md' | 'lg';
    interactive?: boolean;
    bordered?: boolean;
    as?: 'div' | 'article' | 'section';
  }>(),
  { padding: 'md', interactive: false, bordered: true, as: 'div' },
);
</script>

<template>
  <component
    :is="props.as"
    class="ui-card"
    :class="[
      `ui-card--pad-${props.padding}`,
      { 'is-interactive': props.interactive, 'is-bordered': props.bordered },
    ]"
  >
    <slot name="media" />

    <header v-if="props.title || props.subtitle || $slots.header" class="ui-card__header">
      <slot name="header">
        <h3 v-if="props.title" class="ui-card__title">{{ props.title }}</h3>
        <p v-if="props.subtitle" class="ui-card__subtitle">{{ props.subtitle }}</p>
      </slot>
    </header>

    <div class="ui-card__body"><slot /></div>

    <footer v-if="$slots.footer" class="ui-card__footer"><slot name="footer" /></footer>
  </component>
</template>

<style scoped>
.ui-card {
  display: flex;
  flex-direction: column;
  gap: var(--card-gap);
  background-color: var(--card-bg);
  border-radius: var(--card-radius);
  box-shadow: var(--card-shadow);
  color: var(--color-text-primary);
  overflow: hidden;
}

.ui-card.is-bordered {
  border: 1px solid var(--card-border);
}

.ui-card--pad-none {
  padding: 0;
}

.ui-card--pad-sm {
  padding: var(--space-3);
}

.ui-card--pad-md {
  padding: var(--card-padding);
}

.ui-card--pad-lg {
  padding: var(--space-6);
}

.ui-card.is-interactive {
  cursor: pointer;
  transition:
    transform var(--motion-duration-fast) var(--motion-easing-standard),
    border-color var(--motion-duration-fast) var(--motion-easing-standard),
    box-shadow var(--motion-duration-fast) var(--motion-easing-standard);
}

.ui-card.is-interactive:hover {
  transform: translateY(-1px);
  border-color: var(--color-border-brand);
  box-shadow: var(--shadow-md);
}

.ui-card__header {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.ui-card__title {
  margin: 0;
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-semibold);
  line-height: var(--font-line-height-snug);
}

.ui-card__subtitle {
  margin: 0;
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
}

.ui-card__body {
  min-width: 0;
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
}

.ui-card__footer {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding-top: var(--space-3);
  border-top: 1px solid var(--color-border-subtle);
}
</style>

<script setup lang="ts">
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui';
import { uiLabels } from '../labels';
import type { TabItem } from '../types';

const props = withDefaults(
  defineProps<{
    modelValue?: string;
    defaultValue?: string;
    items: TabItem[];
    orientation?: 'horizontal' | 'vertical';
    ariaLabel?: string;
  }>(),
  { orientation: 'horizontal' },
);

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

function onUpdate(value: unknown) {
  if (value === undefined || value === null) return;
  emit('update:modelValue', String(value));
}
</script>

<template>
  <TabsRoot
    class="ui-tabs"
    :class="`ui-tabs--${props.orientation}`"
    :model-value="props.modelValue"
    :default-value="props.defaultValue"
    :orientation="props.orientation"
    @update:model-value="onUpdate"
  >
    <TabsList class="ui-tabs__list" :aria-label="props.ariaLabel ?? uiLabels.tabsAriaLabel">
      <TabsTrigger
        v-for="item in props.items"
        :key="item.value"
        class="ui-tabs__trigger"
        :value="item.value"
        :disabled="item.disabled"
      >
        <span>{{ item.label }}</span>
        <span v-if="item.badge !== undefined" class="ui-tabs__badge">{{ item.badge }}</span>
      </TabsTrigger>
    </TabsList>

    <TabsContent
      v-for="item in props.items"
      :key="`panel-${item.value}`"
      class="ui-tabs__panel"
      :value="item.value"
    >
      <slot :name="`panel-${item.value}`" :item="item">{{ item.label }}</slot>
    </TabsContent>
  </TabsRoot>
</template>

<style scoped>
.ui-tabs {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.ui-tabs--vertical {
  flex-direction: row;
  align-items: flex-start;
}

.ui-tabs__list {
  display: inline-flex;
  align-items: center;
  gap: var(--tabs-gap);
  padding: var(--space-1);
  background-color: var(--tabs-list-bg);
  border-radius: var(--radius-lg);
}

.ui-tabs--vertical .ui-tabs__list {
  flex-direction: column;
  align-items: stretch;
}

.ui-tabs__trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  height: var(--tabs-height);
  padding-inline: var(--tabs-padding-x);
  border: 0;
  border-radius: var(--tabs-radius);
  background: transparent;
  color: var(--tabs-trigger-text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color var(--motion-duration-fast) var(--motion-easing-standard),
    color var(--motion-duration-fast) var(--motion-easing-standard);
}

.ui-tabs__trigger:hover:not([data-disabled]) {
  color: var(--color-text-primary);
}

.ui-tabs__trigger[data-state='active'] {
  background-color: var(--tabs-trigger-active-bg);
  color: var(--tabs-trigger-active-text);
  box-shadow: var(--shadow-sm);
}

.ui-tabs__trigger:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.ui-tabs__trigger[data-disabled] {
  opacity: 0.5;
  cursor: not-allowed;
}

.ui-tabs__badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding-inline: 5px;
  border-radius: var(--radius-full);
  background-color: var(--color-bg-brand-subtle);
  color: var(--color-text-brand);
  font-size: var(--font-size-xs);
}

.ui-tabs__panel {
  min-width: 0;
  outline: none;
}

.ui-tabs__panel[data-state='inactive'] {
  display: none;
}
</style>

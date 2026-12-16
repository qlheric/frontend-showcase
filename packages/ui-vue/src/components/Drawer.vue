<script setup lang="ts">
import DialogShell from './DialogShell.vue';

const props = withDefaults(
  defineProps<{
    open: boolean;
    title?: string;
    description?: string;
    side?: 'right' | 'left' | 'bottom';
    size?: 'sm' | 'md' | 'lg' | 'xl';
    closeOnOverlayClick?: boolean;
    showClose?: boolean;
    ariaLabel?: string;
  }>(),
  { side: 'right', size: 'md', closeOnOverlayClick: true, showClose: true },
);

const emit = defineEmits<{ 'update:open': [value: boolean] }>();
</script>

<template>
  <DialogShell
    variant="drawer"
    :open="props.open"
    :title="props.title"
    :description="props.description"
    :side="props.side"
    :size="props.size"
    :close-on-overlay-click="props.closeOnOverlayClick"
    :show-close="props.showClose"
    :aria-label="props.ariaLabel"
    @update:open="emit('update:open', $event)"
  >
    <template v-if="$slots.title" #title><slot name="title" /></template>
    <template v-if="$slots.description" #description><slot name="description" /></template>
    <slot />
    <template v-if="$slots.footer" #footer><slot name="footer" /></template>
  </DialogShell>
</template>

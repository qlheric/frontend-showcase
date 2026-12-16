<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    checked: boolean;
    indeterminate?: boolean;
    ariaLabel?: string;
    disabled?: boolean;
  }>(),
  { indeterminate: false, disabled: false },
);

const emit = defineEmits<{ toggle: [] }>();

const inputRef = ref<HTMLInputElement | null>(null);

function syncIndeterminate(): void {
  if (inputRef.value) inputRef.value.indeterminate = props.indeterminate;
}

onMounted(syncIndeterminate);
watch(() => props.indeterminate, syncIndeterminate);

function onChange(): void {
  emit('toggle');
}
</script>

<template>
  <input
    ref="inputRef"
    type="checkbox"
    class="selection-checkbox"
    :checked="props.checked"
    :disabled="props.disabled"
    :aria-label="props.ariaLabel"
    @change="onChange"
  />
</template>

<style scoped>
.selection-checkbox {
  width: 16px;
  height: 16px;
  margin: 0;
  accent-color: var(--color-brand-500);
  cursor: pointer;
}

.selection-checkbox:disabled {
  cursor: not-allowed;
}
</style>

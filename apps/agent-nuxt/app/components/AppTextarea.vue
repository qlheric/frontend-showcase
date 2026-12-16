<script setup lang="ts">
import { computed, useId } from 'vue';
import { useFieldContext } from '@showcase/ui-vue';

const props = withDefaults(
  defineProps<{
    modelValue?: string;
    rows?: number;
    placeholder?: string;
    disabled?: boolean;
    maxlength?: number;
    id?: string;
    mono?: boolean;
  }>(),
  { rows: 3, disabled: false, mono: false },
);

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const field = useFieldContext();
const fallbackId = useId();
const textareaId = computed(() => props.id ?? field?.inputId.value ?? `app-textarea-${fallbackId}`);
const describedBy = computed(() => field?.describedBy.value);
const invalid = computed(() => field?.invalid.value ?? false);

function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLTextAreaElement).value);
}
</script>

<template>
  <textarea
    :id="textareaId"
    class="forge-textarea"
    :class="{ 'forge-textarea--mono': mono }"
    :value="modelValue ?? ''"
    :rows="rows"
    :placeholder="placeholder"
    :disabled="disabled"
    :maxlength="maxlength"
    :aria-describedby="describedBy"
    :aria-invalid="invalid || undefined"
    @input="onInput"
  />
</template>

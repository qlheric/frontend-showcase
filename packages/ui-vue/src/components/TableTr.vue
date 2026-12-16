<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    selected?: boolean;
    clickable?: boolean;
  }>(),
  { selected: false, clickable: false },
);

const emit = defineEmits<{ click: [event: MouseEvent] }>();
</script>

<template>
  <tr
    class="ui-tr"
    :class="{ 'is-clickable': props.clickable }"
    :data-selected="props.selected ? 'true' : undefined"
    :aria-selected="props.selected ? 'true' : undefined"
    @click="props.clickable && emit('click', $event)"
  >
    <slot />
  </tr>
</template>

<style scoped>
.ui-tr.is-clickable {
  cursor: pointer;
}
</style>

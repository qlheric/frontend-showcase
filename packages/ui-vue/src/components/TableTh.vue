<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    sortable?: boolean;
    sorted?: 'asc' | 'desc' | null;
    align?: 'start' | 'center' | 'end';
    numeric?: boolean;
    scope?: 'col' | 'row';
    width?: string;
  }>(),
  { sortable: false, sorted: null, align: 'start', numeric: false, scope: 'col' },
);

const emit = defineEmits<{ sort: [] }>();

const ariaSort = props.sortable
  ? props.sorted === 'asc'
    ? 'ascending'
    : props.sorted === 'desc'
      ? 'descending'
      : 'none'
  : undefined;
</script>

<template>
  <th
    class="ui-th"
    :class="[`ui-th--${props.align}`, { 'is-numeric': props.numeric, 'is-sortable': props.sortable }]"
    :scope="props.scope"
    :aria-sort="ariaSort"
    :style="props.width ? { width: props.width } : undefined"
  >
    <button v-if="props.sortable" type="button" class="ui-th__button" @click="emit('sort')">
      <slot />
      <span class="ui-th__indicator" aria-hidden="true">
        {{ props.sorted === 'asc' ? '▲' : props.sorted === 'desc' ? '▼' : '⇅' }}
      </span>
    </button>
    <slot v-else />
  </th>
</template>

<style scoped>
.ui-th--center {
  text-align: center;
}

.ui-th--end {
  text-align: end;
}

.ui-th.is-numeric {
  font-variant-numeric: tabular-nums;
}

.ui-th__button {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.ui-th__button:hover {
  color: var(--color-text-primary);
}

.ui-th__button:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
  border-radius: var(--radius-sm);
}

.ui-th__indicator {
  font-size: 10px;
  color: var(--color-text-tertiary);
}
</style>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    density?: 'compact' | 'default' | 'comfortable';
    stickyHeader?: boolean;
    bordered?: boolean;
    ariaLabel?: string;
  }>(),
  { density: 'default', stickyHeader: false, bordered: true },
);
</script>

<template>
  <div class="ui-table__wrapper" :class="{ 'is-bordered': props.bordered }">
    <table
      class="ui-table"
      :class="[`ui-table--${props.density}`, { 'is-sticky': props.stickyHeader }]"
      :aria-label="props.ariaLabel"
    >
      <slot />
    </table>
  </div>
</template>

<style scoped>
.ui-table__wrapper {
  width: 100%;
  overflow: auto;
  border-radius: var(--radius-lg);
  background-color: var(--color-bg-surface);
}

.ui-table__wrapper.is-bordered {
  border: 1px solid var(--table-border);
}

.ui-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--table-font-size);
  color: var(--color-text-primary);
}

.ui-table--compact {
  --ui-table-row-height: var(--table-row-height-compact);
}

.ui-table--default {
  --ui-table-row-height: var(--table-row-height-default);
}

.ui-table--comfortable {
  --ui-table-row-height: var(--table-row-height-comfortable);
}

.ui-table :deep(th),
.ui-table :deep(td) {
  height: var(--ui-table-row-height);
  padding-inline: var(--table-cell-padding-x);
  border-bottom: 1px solid var(--table-border);
  text-align: start;
  vertical-align: middle;
}

.ui-table :deep(thead th) {
  position: relative;
  background-color: var(--table-header-bg);
  color: var(--table-header-text);
  font-weight: var(--font-weight-medium);
  white-space: nowrap;
}

.ui-table.is-sticky :deep(thead th) {
  position: sticky;
  top: 0;
  z-index: var(--z-sticky);
}

.ui-table :deep(tbody tr:hover) {
  background-color: var(--table-row-hover-bg);
}

.ui-table :deep(tbody tr[data-selected='true']) {
  background-color: var(--table-row-selected-bg);
}

.ui-table :deep(tbody tr:last-child td) {
  border-bottom: 0;
}
</style>

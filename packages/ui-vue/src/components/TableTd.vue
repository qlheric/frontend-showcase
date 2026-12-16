<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    align?: 'start' | 'center' | 'end';
    numeric?: boolean;
    nowrap?: boolean;
    colspan?: number;
    rowspan?: number;
  }>(),
  { align: 'start', numeric: false, nowrap: false },
);
</script>

<template>
  <td
    class="ui-td"
    :class="[`ui-td--${props.align}`, { 'is-numeric': props.numeric, 'is-nowrap': props.nowrap }]"
    :colspan="props.colspan"
    :rowspan="props.rowspan"
  >
    <slot />
  </td>
</template>

<style scoped>
.ui-td {
  color: var(--color-text-primary);
}

.ui-td--center {
  text-align: center;
}

.ui-td--end {
  text-align: end;
}

.ui-td.is-numeric {
  font-variant-numeric: tabular-nums;
}

.ui-td.is-nowrap {
  white-space: nowrap;
}
</style>

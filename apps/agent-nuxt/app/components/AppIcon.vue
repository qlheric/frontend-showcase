<script setup lang="ts">
import { computed } from 'vue';
import type { IconName } from '~/lib/icons';

const props = withDefaults(defineProps<{ name: IconName; size?: number; strokeWidth?: number }>(), {
  size: 16,
  strokeWidth: 1.8,
});

const ICONS: Record<IconName, string[]> = {
  spark: ['M12 2.5l2.1 5.6 5.6 2.1-5.6 2.1L12 18l-2.1-5.7L4.3 10.2l5.6-2.1z', 'M19 15.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z'],
  chat: ['M4 5.5h16v11H9l-5 4z', 'M8 9.5h8', 'M8 12.5h5'],
  workflow: ['M4.5 4.5h5v5h-5z', 'M14.5 14.5h5v5h-5z', 'M9.5 7h3a2 2 0 0 1 2 2v5.5', 'M14.5 7h2.5a2 2 0 0 1 2 2v2'],
  sun: [
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    'M12 2.5v2',
    'M12 19.5v2',
    'M4.6 4.6l1.4 1.4',
    'M18 18l1.4 1.4',
    'M2.5 12h2',
    'M19.5 12h2',
    'M4.6 19.4L6 18',
    'M18 6l1.4-1.4',
  ],
  moon: ['M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.8 6.8 0 0 0 9.7 9.7z'],
  plus: ['M12 5v14', 'M5 12h14'],
  play: ['M8 5.5v13l10.5-6.5z'],
  stop: ['M7 7h10v10H7z'],
  refresh: ['M20 12a8 8 0 1 1-2.4-5.7', 'M20 4v4.5h-4.5'],
  trash: ['M4 7h16', 'M9.5 7V4.5h5V7', 'M6.5 7l1 12.5h9l1-12.5', 'M10 11v5.5', 'M14 11v5.5'],
  terminal: ['M5 7l5 5-5 5', 'M12 17h7'],
  search: ['M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z', 'M15.8 15.8L20 20'],
  file: ['M6.5 3.5h7l4 4v13h-11z', 'M13.5 3.5v4h4', 'M9.5 12.5h5', 'M9.5 16h5'],
  check: ['M5 12.5l4.5 4.5L19.5 6.5'],
  chevron: ['M9 6l6 6-6 6'],
  alert: ['M12 4l9 16H3z', 'M12 10v4', 'M12 17h.01'],
  send: ['M21 3L10.5 13.5', 'M21 3l-6.5 18-4-8-8-4z'],
  'arrow-right': ['M5 12h14', 'M13 6l6 6-6 6'],
  database: [
    'M4.5 6c0-1.6 3.4-2.8 7.5-2.8s7.5 1.2 7.5 2.8-3.4 2.8-7.5 2.8S4.5 7.6 4.5 6z',
    'M4.5 6v6c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8V6',
    'M4.5 12v6c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-6',
  ],
  branch: ['M6 4v9a3 3 0 0 0 3 3h6', 'M15 13l3 3-3 3', 'M6 4h.01'],
  x: ['M6 6l12 12', 'M18 6L6 18'],
  menu: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
  clock: ['M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z', 'M12 7.5V12l3 2'],
  layers: ['M12 3.5l9 4.8-9 4.8-9-4.8z', 'M3 13l9 4.8 9-4.8', 'M3 17l9 4.8 9-4.8'],
};

const paths = computed(() => ICONS[props.name] ?? []);
</script>

<template>
  <svg
    class="app-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path v-for="(d, index) in paths" :key="index" :d="d" />
  </svg>
</template>

<style scoped>
.app-icon {
  display: inline-block;
  flex: 0 0 auto;
  vertical-align: middle;
}
</style>

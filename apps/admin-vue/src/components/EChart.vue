<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { init, type ECharts, type EChartsCoreOption } from '@/lib/echarts';

const props = withDefaults(
  defineProps<{
    option: EChartsCoreOption;
    ariaLabel: string;
    height?: string;
  }>(),
  { height: '280px' },
);

const containerRef = ref<HTMLDivElement | null>(null);
let chart: ECharts | null = null;
let observer: ResizeObserver | null = null;

function render(): void {
  if (!chart) return;
  chart.setOption(props.option, { notMerge: true });
}

onMounted(() => {
  const el = containerRef.value;
  // Layout-less environments (happy-dom) report a zero width; skip initialisation there.
  if (!el || el.clientWidth === 0) return;
  chart = init(el, undefined, { renderer: 'canvas' });
  render();
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => chart?.resize());
    observer.observe(el);
  }
});

watch(() => props.option, render, { deep: true });

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = null;
  chart?.dispose();
  chart = null;
});
</script>

<template>
  <div
    ref="containerRef"
    class="echart"
    :style="{ height: props.height }"
    role="img"
    :aria-label="props.ariaLabel"
  />
</template>

<style scoped>
.echart {
  width: 100%;
  min-width: 0;
}
</style>

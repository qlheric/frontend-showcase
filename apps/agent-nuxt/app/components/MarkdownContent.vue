<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { renderMarkdown, renderMarkdownSync } from '~/lib/markdown';

const props = withDefaults(
  defineProps<{
    source: string;
    /** When true, only the fast sync render runs until the stream settles. */
    streaming?: boolean;
  }>(),
  { streaming: false },
);

const html = ref('');
let sequence = 0;
let timer: ReturnType<typeof setTimeout> | null = null;

function clearTimer() {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
}

async function upgradeWithShiki() {
  const target = props.source;
  const id = ++sequence;
  try {
    const rendered = await renderMarkdown(target);
    if (id === sequence) html.value = rendered;
  } catch {
    // Keep the already-sanitized sync render if highlighting fails.
  }
}

function schedule() {
  sequence += 1;
  html.value = renderMarkdownSync(props.source);
  clearTimer();
  if (props.streaming) {
    // Debounce the expensive Shiki pass while tokens are still arriving.
    timer = setTimeout(() => {
      timer = null;
      void upgradeWithShiki();
    }, 260);
  } else {
    void upgradeWithShiki();
  }
}

watch(() => props.source, schedule, { immediate: true });
watch(
  () => props.streaming,
  (streaming) => {
    if (!streaming) schedule();
  },
);

onBeforeUnmount(() => {
  clearTimer();
  sequence += 1;
});
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -- output is sanitized by DOMPurify in ~/lib/markdown -->
  <div class="markdown" v-html="html" />
</template>

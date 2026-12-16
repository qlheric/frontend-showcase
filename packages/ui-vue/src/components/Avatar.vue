<script setup lang="ts">
import { computed } from 'vue';
import { AvatarFallback, AvatarImage, AvatarRoot } from 'reka-ui';
import type { Size } from '../types';

const props = withDefaults(
  defineProps<{
    src?: string;
    alt?: string;
    fallback?: string;
    size?: Size;
    shape?: 'circle' | 'square';
    /** Delay before the fallback appears while an image is still loading. */
    fallbackDelay?: number;
  }>(),
  { size: 'md', shape: 'circle', fallbackDelay: 200 },
);

const initials = computed(() => {
  const source = props.fallback ?? props.alt ?? '';
  const words = source.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ''}${words[words.length - 1]![0] ?? ''}`.toUpperCase();
});

// The delay only exists to avoid a flash of initials while the image loads, so
// it is pointless (and blocks rendering) when no image is present. Reka renders
// the fallback synchronously only when `delayMs` is `undefined`, and never
// renders it at all when `delayMs` is `0`.
const fallbackDelay = computed(() =>
  props.src && props.fallbackDelay > 0 ? props.fallbackDelay : undefined,
);
</script>

<template>
  <AvatarRoot
    class="ui-avatar"
    :class="[`ui-avatar--${props.size}`, `ui-avatar--${props.shape}`]"
    :title="props.alt"
  >
    <AvatarImage v-if="props.src" class="ui-avatar__image" :src="props.src" :alt="props.alt ?? ''" />
    <AvatarFallback class="ui-avatar__fallback" :delay-ms="fallbackDelay">{{ initials }}</AvatarFallback>
  </AvatarRoot>
</template>

<style scoped>
.ui-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  overflow: hidden;
  background-color: var(--avatar-bg);
  color: var(--avatar-text);
  font-size: var(--avatar-font-size);
  font-weight: var(--font-weight-semibold);
  user-select: none;
}

.ui-avatar--circle {
  border-radius: var(--avatar-radius);
}

.ui-avatar--square {
  border-radius: var(--radius-md);
}

.ui-avatar--sm {
  width: var(--avatar-size-sm);
  height: var(--avatar-size-sm);
  font-size: 11px;
}

.ui-avatar--md {
  width: var(--avatar-size-md);
  height: var(--avatar-size-md);
}

.ui-avatar--lg {
  width: var(--avatar-size-lg);
  height: var(--avatar-size-lg);
  font-size: var(--font-size-md);
}

.ui-avatar__image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.ui-avatar__fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
}
</style>

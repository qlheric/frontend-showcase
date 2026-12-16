<script setup lang="ts">
import {
  TooltipArrow,
  TooltipContent,
  TooltipPortal,
  TooltipProvider,
  TooltipRoot,
  TooltipTrigger,
} from 'reka-ui';

const props = withDefaults(
  defineProps<{
    content?: string;
    side?: 'top' | 'right' | 'bottom' | 'left';
    align?: 'start' | 'center' | 'end';
    delayDuration?: number;
    disabled?: boolean;
  }>(),
  { side: 'top', align: 'center', delayDuration: 200, disabled: false },
);
</script>

<template>
  <TooltipProvider :delay-duration="props.delayDuration">
    <TooltipRoot :disabled="props.disabled">
      <TooltipTrigger as-child class="ui-tooltip__trigger">
        <slot />
      </TooltipTrigger>

      <TooltipPortal>
        <TooltipContent
          class="ui-tooltip__content"
          :side="props.side"
          :align="props.align"
          :side-offset="6"
        >
          <slot name="content">{{ props.content }}</slot>
          <TooltipArrow class="ui-tooltip__arrow" />
        </TooltipContent>
      </TooltipPortal>
    </TooltipRoot>
  </TooltipProvider>
</template>

<style scoped>
.ui-tooltip__trigger {
  display: inline-flex;
}

.ui-tooltip__content {
  z-index: var(--z-tooltip);
  max-width: 320px;
  padding: var(--tooltip-padding-y) var(--tooltip-padding-x);
  background-color: var(--tooltip-bg);
  color: var(--tooltip-text);
  border-radius: var(--tooltip-radius);
  box-shadow: var(--tooltip-shadow);
  font-size: var(--tooltip-font-size);
  line-height: var(--font-line-height-snug);
  animation: ui-tooltip-in var(--motion-duration-fast) var(--motion-easing-standard);
}

.ui-tooltip__arrow {
  fill: var(--tooltip-bg);
}

@keyframes ui-tooltip-in {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
}
</style>

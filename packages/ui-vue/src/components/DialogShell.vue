<script setup lang="ts">
import { computed, useSlots } from 'vue';
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
  VisuallyHidden,
} from 'reka-ui';
import { uiLabels } from '../labels';

const props = withDefaults(
  defineProps<{
    open: boolean;
    title?: string;
    description?: string;
    variant?: 'modal' | 'drawer';
    side?: 'right' | 'left' | 'bottom';
    size?: 'sm' | 'md' | 'lg' | 'xl';
    closeOnOverlayClick?: boolean;
    showClose?: boolean;
    ariaLabel?: string;
  }>(),
  {
    variant: 'modal',
    side: 'right',
    size: 'md',
    closeOnOverlayClick: true,
    showClose: true,
  },
);

const emit = defineEmits<{ 'update:open': [value: boolean] }>();

const slots = useSlots();
const hasDescription = computed(() => Boolean(props.description || slots.description));
const resolvedAriaLabel = computed(() => props.ariaLabel ?? uiLabels.dialogAriaLabel);

// Reka always generates a description id and points `aria-describedby` at it,
// which warns when no `DialogDescription` is rendered. Opt out explicitly when
// the consumer supplied no description, and leave the association untouched
// when one exists.
const describedByOverride = computed(() =>
  hasDescription.value ? {} : { 'aria-describedby': undefined },
);

function onPointerDownOutside(event: Event) {
  if (!props.closeOnOverlayClick) event.preventDefault();
}
</script>

<template>
  <DialogRoot :open="open" modal @update:open="emit('update:open', $event)">
    <DialogPortal>
      <DialogOverlay class="ui-dialog__overlay" />
      <DialogContent
        v-bind="describedByOverride"
        class="ui-dialog__content"
        :class="[
          `ui-dialog--${variant}`,
          `ui-dialog--${size}`,
          variant === 'drawer' ? `ui-dialog--${side}` : '',
        ]"
        @pointer-down-outside="onPointerDownOutside"
      >
        <header class="ui-dialog__header">
          <DialogTitle v-if="title || $slots.title" class="ui-dialog__title">
            <slot name="title">{{ title }}</slot>
          </DialogTitle>
          <VisuallyHidden v-else>
            <DialogTitle>{{ resolvedAriaLabel }}</DialogTitle>
          </VisuallyHidden>

          <DialogDescription v-if="description || $slots.description" class="ui-dialog__description">
            <slot name="description">{{ description }}</slot>
          </DialogDescription>

          <DialogClose v-if="showClose" class="ui-dialog__close" :aria-label="uiLabels.dialogClose">
            <span aria-hidden="true">✕</span>
          </DialogClose>
        </header>

        <div class="ui-dialog__body"><slot /></div>

        <footer v-if="$slots.footer" class="ui-dialog__footer"><slot name="footer" /></footer>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped>
.ui-dialog__overlay {
  position: fixed;
  inset: 0;
  z-index: var(--z-overlay);
  background-color: var(--modal-overlay);
  animation: ui-dialog-fade var(--motion-duration-normal) var(--motion-easing-standard);
}

.ui-dialog__content {
  position: fixed;
  z-index: var(--z-modal);
  display: flex;
  flex-direction: column;
  gap: var(--modal-gap);
  background-color: var(--modal-bg);
  border: 1px solid var(--modal-border);
  box-shadow: var(--modal-shadow);
  color: var(--color-text-primary);
  outline: none;
}

.ui-dialog__content:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

/* ---- modal ---- */
.ui-dialog--modal {
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: min(92vw, var(--dialog-width, 520px));
  max-height: min(86dvh, 900px);
  padding: var(--modal-padding);
  border-radius: var(--modal-radius);
  animation: ui-dialog-pop var(--motion-duration-normal) var(--motion-easing-emphasized);
}

.ui-dialog--modal.ui-dialog--sm {
  --dialog-width: 380px;
}

.ui-dialog--modal.ui-dialog--md {
  --dialog-width: 520px;
}

.ui-dialog--modal.ui-dialog--lg {
  --dialog-width: 720px;
}

.ui-dialog--modal.ui-dialog--xl {
  --dialog-width: 960px;
}

/* ---- drawer ---- */
.ui-dialog--drawer {
  padding: var(--drawer-padding);
  background-color: var(--drawer-bg);
  border-color: var(--drawer-border);
}

.ui-dialog--drawer.ui-dialog--right,
.ui-dialog--drawer.ui-dialog--left {
  top: 0;
  bottom: 0;
  width: min(100vw, var(--drawer-width, 480px));
  max-height: 100dvh;
}

.ui-dialog--drawer.ui-dialog--right {
  right: 0;
  border-right: 0;
  animation: ui-dialog-slide-left var(--motion-duration-slow) var(--motion-easing-emphasized);
}

.ui-dialog--drawer.ui-dialog--left {
  left: 0;
  border-left: 0;
  animation: ui-dialog-slide-right var(--motion-duration-slow) var(--motion-easing-emphasized);
}

.ui-dialog--drawer.ui-dialog--bottom {
  right: 0;
  bottom: 0;
  left: 0;
  max-height: 82dvh;
  border-bottom: 0;
  border-radius: var(--radius-xl) var(--radius-xl) 0 0;
  animation: ui-dialog-slide-up var(--motion-duration-slow) var(--motion-easing-emphasized);
}

.ui-dialog--drawer.ui-dialog--sm {
  --drawer-width: var(--drawer-width-sm);
}

.ui-dialog--drawer.ui-dialog--md {
  --drawer-width: var(--drawer-width-md);
}

.ui-dialog--drawer.ui-dialog--lg {
  --drawer-width: var(--drawer-width-lg);
}

.ui-dialog--drawer.ui-dialog--xl {
  --drawer-width: 820px;
}

/* ---- parts ---- */
.ui-dialog__header {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding-inline-end: var(--space-8);
}

.ui-dialog__title {
  margin: 0;
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-semibold);
  line-height: var(--font-line-height-snug);
}

.ui-dialog__description {
  margin: 0;
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
}

.ui-dialog__close {
  position: absolute;
  top: -2px;
  right: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text-tertiary);
  cursor: pointer;
  transition: background-color var(--motion-duration-fast) var(--motion-easing-standard);
}

.ui-dialog__close:hover {
  background-color: var(--color-action-ghost-bg-hover);
  color: var(--color-text-primary);
}

.ui-dialog__close:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.ui-dialog__body {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  font-size: var(--font-size-md);
}

.ui-dialog__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-3);
}

@keyframes ui-dialog-fade {
  from {
    opacity: 0;
  }
}

@keyframes ui-dialog-pop {
  from {
    opacity: 0;
    transform: translate(-50%, -46%) scale(0.97);
  }
}

@keyframes ui-dialog-slide-left {
  from {
    transform: translateX(24px);
    opacity: 0;
  }
}

@keyframes ui-dialog-slide-right {
  from {
    transform: translateX(-24px);
    opacity: 0;
  }
}

@keyframes ui-dialog-slide-up {
  from {
    transform: translateY(24px);
    opacity: 0;
  }
}
</style>

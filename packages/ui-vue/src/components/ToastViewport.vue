<script setup lang="ts">
import { useToast } from '../composables/toast';
import { uiLabels } from '../labels';

const { toasts, dismiss, pause, resume } = useToast();
</script>

<template>
  <Teleport to="body">
    <div
      class="ui-toast__viewport"
      role="region"
      :aria-label="uiLabels.toastRegion"
      aria-live="polite"
    >
      <TransitionGroup name="ui-toast">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          class="ui-toast"
          :class="`ui-toast--${toast.tone}`"
          role="status"
          @mouseenter="pause(toast.id)"
          @mouseleave="resume(toast.id)"
          @focusin="pause(toast.id)"
          @focusout="resume(toast.id)"
        >
          <div class="ui-toast__content">
            <p class="ui-toast__title">{{ toast.title }}</p>
            <p v-if="toast.description" class="ui-toast__description">{{ toast.description }}</p>
          </div>

          <div class="ui-toast__actions">
            <button
              v-if="toast.action"
              type="button"
              class="ui-toast__action"
              @click="toast.action.onClick()"
            >
              {{ toast.action.label }}
            </button>
            <button
              v-if="toast.dismissible"
              type="button"
              class="ui-toast__close"
              :aria-label="uiLabels.toastClose"
              @click="dismiss(toast.id)"
            >
              <span aria-hidden="true">✕</span>
            </button>
          </div>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.ui-toast__viewport {
  position: fixed;
  right: var(--space-5);
  bottom: var(--space-5);
  z-index: var(--z-toast);
  display: flex;
  flex-direction: column;
  gap: var(--toast-gap);
  width: min(100vw - 2 * var(--space-5), var(--toast-width));
  pointer-events: none;
}

.ui-toast {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--toast-padding);
  background-color: var(--toast-bg);
  border: 1px solid var(--toast-border);
  border-inline-start-width: 3px;
  border-radius: var(--toast-radius);
  box-shadow: var(--toast-shadow);
  pointer-events: auto;
}

.ui-toast--neutral {
  border-inline-start-color: var(--color-border-strong);
}

.ui-toast--success {
  border-inline-start-color: var(--color-solid-success-bg);
}

.ui-toast--warning {
  border-inline-start-color: var(--color-solid-warning-bg);
}

.ui-toast--danger {
  border-inline-start-color: var(--color-solid-danger-bg);
}

.ui-toast--info {
  border-inline-start-color: var(--color-solid-info-bg);
}

.ui-toast__content {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ui-toast__title {
  margin: 0;
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-primary);
}

.ui-toast__description {
  margin: 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
}

.ui-toast__actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex: 0 0 auto;
}

.ui-toast__action {
  padding: 2px 8px;
  border: 1px solid var(--color-border-default);
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-text-brand);
  font-size: var(--font-size-xs);
  cursor: pointer;
}

.ui-toast__action:hover {
  background-color: var(--color-bg-brand-subtle);
}

.ui-toast__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-text-tertiary);
  cursor: pointer;
}

.ui-toast__close:hover {
  background-color: var(--color-action-ghost-bg-hover);
  color: var(--color-text-primary);
}

.ui-toast__action:focus-visible,
.ui-toast__close:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.ui-toast-enter-active,
.ui-toast-leave-active {
  transition:
    opacity var(--motion-duration-normal) var(--motion-easing-standard),
    transform var(--motion-duration-normal) var(--motion-easing-emphasized);
}

.ui-toast-enter-from,
.ui-toast-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.98);
}
</style>

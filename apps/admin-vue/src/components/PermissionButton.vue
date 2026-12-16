<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { UiButton, UiTooltip, type ButtonVariant, type Size } from '@showcase/ui-vue';
import type { Permission } from '@/permissions';
import { useSessionStore } from '@/stores/session';

const props = withDefaults(
  defineProps<{
    permission: Permission;
    /** `disable` keeps the button visible with an explanatory tooltip; `hide` removes it. */
    mode?: 'disable' | 'hide';
    variant?: ButtonVariant;
    size?: Size;
    type?: 'button' | 'submit' | 'reset';
    loading?: boolean;
    disabled?: boolean;
    block?: boolean;
    iconOnly?: boolean;
    ariaLabel?: string;
  }>(),
  {
    mode: 'disable',
    variant: 'primary',
    size: 'md',
    type: 'button',
    loading: false,
    disabled: false,
    block: false,
    iconOnly: false,
  },
);

const emit = defineEmits<{ click: [event: MouseEvent] }>();

const { t } = useI18n();
const session = useSessionStore();

const allowed = computed(() => session.can(props.permission));
const tooltip = computed(() =>
  t('permissions.denied', {
    role: t(`roles.${session.role}`),
    permission: t(`permissions.labels.${props.permission}`),
  }),
);

function onClick(event: MouseEvent): void {
  if (!allowed.value) return;
  emit('click', event);
}
</script>

<template>
  <template v-if="allowed">
    <UiButton
      :variant="variant"
      :size="size"
      :type="type"
      :loading="loading"
      :disabled="disabled"
      :block="block"
      :icon-only="iconOnly"
      :ariaLabel="ariaLabel"
      @click="onClick"
    >
      <template v-if="$slots.icon" #icon><slot name="icon" /></template>
      <slot />
      <template v-if="$slots.trailing" #trailing><slot name="trailing" /></template>
    </UiButton>
  </template>

  <template v-else-if="mode === 'disable'">
    <UiTooltip :content="tooltip">
      <span class="permission-gate" tabindex="0" :title="tooltip" :data-permission="permission">
        <UiButton
          :variant="variant"
          :size="size"
          :type="type"
          disabled
          :block="block"
          :icon-only="iconOnly"
          :ariaLabel="ariaLabel"
        >
          <template v-if="$slots.icon" #icon><slot name="icon" /></template>
          <slot />
          <template v-if="$slots.trailing" #trailing><slot name="trailing" /></template>
        </UiButton>
      </span>
    </UiTooltip>
  </template>
</template>

<style scoped>
.permission-gate {
  display: inline-flex;
  max-width: 100%;
  border-radius: var(--button-radius);
}

.permission-gate :deep(.ui-button) {
  pointer-events: none;
}
</style>

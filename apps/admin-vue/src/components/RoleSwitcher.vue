<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { UiSelect, type SelectOption } from '@showcase/ui-vue';
import { useRoleSwitch } from '@/composables/useRoleSwitch';
import { ROLES } from '@/permissions';
import { useSessionStore } from '@/stores/session';

const { t } = useI18n();
const session = useSessionStore();
const { switchRole } = useRoleSwitch();

const options = computed<SelectOption[]>(() =>
  ROLES.map((role) => ({ value: role, label: t(`roles.${role}`) })),
);
</script>

<template>
  <div class="role-switcher">
    <UiSelect
      :model-value="session.role"
      :options="options"
      size="sm"
      :ariaLabel="t('roles.switchLabel')"
      @update:model-value="switchRole"
    />
  </div>
</template>

<style scoped>
.role-switcher {
  width: 128px;
  flex: 0 0 auto;
}

@media (max-width: 720px) {
  .role-switcher {
    width: 104px;
  }
}
</style>

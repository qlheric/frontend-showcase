<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { UiButton, UiDrawer } from '@showcase/ui-vue';
import MockSettingsPanel from './MockSettingsPanel.vue';
import { useUiStore } from '@/stores/ui';

const { t } = useI18n();
const ui = useUiStore();

const open = computed<boolean>({
  get: () => ui.mockDrawerOpen,
  set: (value) => {
    if (value) ui.openMockDrawer();
    else ui.closeMockDrawer();
  },
});
</script>

<template>
  <UiDrawer
    v-model:open="open"
    :title="t('mock.title')"
    :description="t('mock.description')"
    size="md"
    :ariaLabel="t('mock.title')"
  >
    <MockSettingsPanel />
    <template #footer>
      <UiButton variant="secondary" @click="ui.closeMockDrawer()">{{ t('common.close') }}</UiButton>
    </template>
  </UiDrawer>
</template>

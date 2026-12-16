<script setup lang="ts">
import { watchEffect } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterView, useRoute } from 'vue-router';
import { UiToastViewport } from '@showcase/ui-vue';
import { readRouteMeta } from '@/router';
import { useMockStore } from '@/stores/mock';
import { useUiStore } from '@/stores/ui';

const route = useRoute();
const { t } = useI18n();
const ui = useUiStore();

// Instantiate early so persisted mock switches (latency, failures, empty) are applied
// before the first request leaves the layout.
useMockStore();

watchEffect(() => {
  const appName = t('common.appName');
  const meta = readRouteMeta(route.meta);
  // Reading the reactive locale makes the title update when the language toggles.
  document.documentElement.lang = ui.locale;
  document.title = meta.titleKey ? `${t(meta.titleKey)} · ${appName}` : appName;
});
</script>

<template>
  <RouterView />
  <UiToastViewport />
</template>

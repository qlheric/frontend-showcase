<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  addToast,
  UiButton,
  UiCheckbox,
  UiField,
  UiRadioGroup,
  type RadioOption,
} from '@showcase/ui-vue';
import AppIcon from './AppIcon.vue';
import { useRefreshAllQueries } from '@/api/queries';
import { resetApprovalsDb } from '@/mocks/data/approvals';
import {
  FAILURE_MODES,
  isFailureMode,
  LATENCY_OPTIONS,
  resetRequestCounter,
} from '@/mocks/runtime';
import { useMockStore } from '@/stores/mock';

const { t } = useI18n();
const mock = useMockStore();
const refreshAll = useRefreshAllQueries();

const latencyValue = computed<string>({
  get: () => String(mock.latencyMs),
  set: (value) => mock.setLatency(Number(value)),
});

const failureValue = computed<string>({
  get: () => mock.failureMode,
  set: (value) => {
    if (isFailureMode(value)) mock.setFailureMode(value);
  },
});

const latencyOptions = computed<RadioOption[]>(() =>
  LATENCY_OPTIONS.map((ms) => ({ value: String(ms), label: t('mock.latencyValue', { ms }) })),
);

const failureOptions = computed<RadioOption[]>(() =>
  FAILURE_MODES.map((mode) => ({ value: mode, label: t(`mock.failureMode.${mode}`) })),
);

function applyAndRefresh(): void {
  resetRequestCounter();
  void refreshAll();
  addToast({ title: t('mock.applied'), tone: 'info', duration: 3000 });
}

function resetDemoData(): void {
  resetApprovalsDb();
  resetRequestCounter();
  void refreshAll();
  addToast({ title: t('mock.resetDataDone'), tone: 'success', duration: 3000 });
}
</script>

<template>
  <div class="mock-panel">
    <UiField :label="t('mock.latency')" :hint="t('mock.currentLatency', { ms: mock.latencyMs })">
      <UiRadioGroup
        v-model="latencyValue"
        :options="latencyOptions"
        orientation="horizontal"
        :aria-label="t('mock.latency')"
      />
    </UiField>

    <UiField :label="t('mock.failure')">
      <UiRadioGroup
        v-model="failureValue"
        :options="failureOptions"
        orientation="vertical"
        :aria-label="t('mock.failure')"
      />
    </UiField>

    <UiCheckbox
      :model-value="mock.empty"
      :label="t('mock.empty')"
      :description="t('mock.emptyDesc')"
      @update:model-value="(value) => mock.setEmpty(value === true)"
    />

    <div class="mock-panel__actions">
      <UiButton variant="secondary" size="sm" @click="applyAndRefresh">
        <template #icon><AppIcon name="refresh" :size="15" /></template>
        {{ t('mock.applyRefresh') }}
      </UiButton>
      <UiButton variant="secondary" size="sm" @click="resetDemoData">
        <template #icon><AppIcon name="sparkles" :size="15" /></template>
        {{ t('mock.resetData') }}
      </UiButton>
    </div>

    <p class="mock-panel__note">{{ t('mock.note') }}</p>
  </div>
</template>

<style scoped>
.mock-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.mock-panel__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.mock-panel__note {
  margin: 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
}
</style>

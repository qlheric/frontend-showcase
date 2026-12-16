<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { addToast, UiButton, UiCard, UiTable, UiTableTd, UiTableTh } from '@showcase/ui-vue';
import AppIcon from '@/components/AppIcon.vue';
import MockSettingsPanel from '@/components/MockSettingsPanel.vue';
import PageHeader from '@/components/PageHeader.vue';
import { useRefreshAllQueries } from '@/api/queries';
import { resetApprovalsDb } from '@/mocks/data/approvals';
import { PERMISSIONS, ROLES, roleHasPermission } from '@/permissions';
import { useSessionStore } from '@/stores/session';

const { t } = useI18n();
const session = useSessionStore();
const refreshAll = useRefreshAllQueries();

const currentRoleLabel = computed(() => t(`roles.${session.role}`));

function resetData(): void {
  resetApprovalsDb();
  void refreshAll();
  addToast({ title: t('settings.dataResetDone'), tone: 'success', duration: 3000 });
}
</script>

<template>
  <div class="page settings-page">
    <PageHeader :title="t('settings.title')" :subtitle="t('settings.subtitle')" />

    <div class="settings-layout">
      <UiCard class="settings-card" :title="t('settings.mockTitle')" :subtitle="t('settings.mockSubtitle')">
        <MockSettingsPanel />
      </UiCard>

      <div class="settings-side">
        <UiCard class="settings-card" :title="t('settings.dataTitle')">
          <div class="settings-data">
            <p class="settings-data__desc">{{ t('settings.dataDesc') }}</p>
            <UiButton variant="secondary" size="sm" @click="resetData">
              <template #icon><AppIcon name="refresh" :size="15" /></template>
              {{ t('settings.dataReset') }}
            </UiButton>
          </div>
        </UiCard>

        <div class="settings-note" role="note">
          <span class="settings-note__icon" aria-hidden="true">
            <AppIcon name="shield" :size="18" />
          </span>
          <p class="settings-note__text">{{ t('settings.guardNote') }}</p>
        </div>
      </div>

      <UiCard class="settings-card settings-card--matrix" :title="t('settings.permissionsTitle')" :subtitle="t('settings.permissionsSubtitle')">
        <p class="settings-current">
          <AppIcon name="user" :size="14" />
          <span>{{ t('settings.permissions.current', { role: currentRoleLabel }) }}</span>
        </p>
        <UiTable
          density="compact"
          :bordered="false"
          class="matrix-table"
          :ariaLabel="t('settings.permissionsTitle')"
        >
          <thead>
            <tr>
              <UiTableTh scope="col">{{ t('settings.permissions.permission') }}</UiTableTh>
              <UiTableTh
                v-for="role in ROLES"
                :key="role"
                scope="col"
                align="center"
                :class="{ 'is-current-role': role === session.role }"
              >
                <span class="matrix-role">{{ t(`roles.${role}`) }}</span>
              </UiTableTh>
            </tr>
          </thead>
          <tbody>
            <tr v-for="permission in PERMISSIONS" :key="permission">
              <UiTableTd>
                <span class="matrix-permission">{{ t(`permissions.labels.${permission}`) }}</span>
                <span class="matrix-code mono">{{ permission }}</span>
              </UiTableTd>
              <UiTableTd
                v-for="role in ROLES"
                :key="role"
                align="center"
                :class="{ 'is-current-role': role === session.role }"
              >
                <span
                  v-if="roleHasPermission(role, permission)"
                  class="matrix-mark matrix-mark--yes"
                  :title="t('settings.permissions.allowed')"
                >
                  <AppIcon name="check" :size="15" />
                  <span class="sr-only">
                    {{ t(`roles.${role}`) }} · {{ t(`permissions.labels.${permission}`) }} ·
                    {{ t('settings.permissions.allowed') }}
                  </span>
                </span>
                <span
                  v-else
                  class="matrix-mark matrix-mark--no"
                  :title="t('settings.permissions.denied')"
                >
                  <AppIcon name="lock" :size="13" />
                  <span class="sr-only">
                    {{ t(`roles.${role}`) }} · {{ t(`permissions.labels.${permission}`) }} ·
                    {{ t('settings.permissions.denied') }}
                  </span>
                </span>
              </UiTableTd>
            </tr>
          </tbody>
        </UiTable>
      </UiCard>
    </div>
  </div>
</template>

<style scoped>
.settings-page {
  display: flex;
  flex-direction: column;
  gap: var(--layout-section-gap);
}

.settings-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: var(--layout-section-gap);
  align-items: start;
}

.settings-card--matrix {
  grid-column: 1 / -1;
}

.settings-side {
  display: flex;
  flex-direction: column;
  gap: var(--layout-section-gap);
  min-width: 0;
}

.settings-data {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);
}

.settings-data__desc {
  margin: 0;
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  line-height: var(--font-line-height-normal);
}

.settings-note {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg);
  background-color: var(--color-bg-sunken);
}

.settings-note__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex: 0 0 auto;
  border-radius: var(--radius-md);
  background-color: var(--color-bg-brand-subtle);
  color: var(--color-text-brand);
}

.settings-note__text {
  margin: 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
  line-height: var(--font-line-height-normal);
}

.settings-current {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0 0 var(--space-3);
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
}

.matrix-table :deep(table) {
  width: 100%;
}

.matrix-table :deep(td),
.matrix-table :deep(th) {
  vertical-align: middle;
}

.matrix-role {
  font-weight: var(--font-weight-semibold);
}

.matrix-table :deep(.is-current-role) {
  background-color: color-mix(in srgb, var(--color-brand-500) 9%, transparent);
}

.matrix-permission {
  display: inline;
  color: var(--color-text-primary);
  font-weight: var(--font-weight-medium);
}

.matrix-code {
  display: inline-block;
  margin-inline-start: var(--space-2);
  font-size: 11px;
  color: var(--color-text-tertiary);
}

.matrix-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: var(--radius-full);
}

.matrix-mark--yes {
  background-color: var(--color-feedback-success-bg);
  color: var(--color-feedback-success-text);
}

.matrix-mark--no {
  background-color: var(--color-bg-sunken);
  color: var(--color-text-tertiary);
}

@media (max-width: 980px) {
  .settings-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

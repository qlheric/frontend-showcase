<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink, useRouter } from 'vue-router';
import {
  UiBadge,
  UiButton,
  UiInput,
  UiTable,
  UiTableTd,
  UiTableTh,
  UiTableTr,
  type Tone,
} from '@showcase/ui-vue';
import AppIcon from '@/components/AppIcon.vue';
import PageHeader from '@/components/PageHeader.vue';
import SegmentedControl from '@/components/SegmentedControl.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useApprovalsQuery } from '@/api/queries';
import type { ApprovalPriority, ApprovalRequest, ApprovalStatus } from '@/api/types';
import { useFormatters } from '@/i18n/format';

type StatusFilter = 'all' | ApprovalStatus;

const STATUS_TONE: Record<ApprovalStatus, Tone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

const PRIORITY_TONE: Record<ApprovalPriority, Tone> = {
  low: 'neutral',
  normal: 'info',
  high: 'danger',
};

const { t } = useI18n();
const fmt = useFormatters();
const router = useRouter();

const query = useApprovalsQuery();
const statusFilter = ref<StatusFilter>('all');
const search = ref('');

const items = computed<ApprovalRequest[]>(() => query.data.value?.items ?? []);
const isInitialLoading = computed(() => query.isPending.value && !query.data.value);
const isError = computed(() => query.status.value === 'error');

const counts = computed(() => {
  const result = { all: items.value.length, pending: 0, approved: 0, rejected: 0 };
  for (const item of items.value) result[item.status] += 1;
  return result;
});

const statusOptions = computed<{ value: StatusFilter; label: string }[]>(() => [
  { value: 'all', label: `${t('approvals.tabs.all')} · ${fmt.integer(counts.value.all)}` },
  { value: 'pending', label: `${t('approvals.tabs.pending')} · ${fmt.integer(counts.value.pending)}` },
  { value: 'approved', label: `${t('approvals.tabs.approved')} · ${fmt.integer(counts.value.approved)}` },
  { value: 'rejected', label: `${t('approvals.tabs.rejected')} · ${fmt.integer(counts.value.rejected)}` },
]);

const filtered = computed<ApprovalRequest[]>(() => {
  const term = search.value.trim().toLowerCase();
  return items.value.filter((item) => {
    if (statusFilter.value !== 'all' && item.status !== statusFilter.value) return false;
    if (!term) return true;
    return (
      item.id.toLowerCase().includes(term) ||
      item.title.toLowerCase().includes(term) ||
      item.requester.toLowerCase().includes(term)
    );
  });
});

function detailRoute(id: string) {
  return { name: 'approval-detail', params: { id } };
}

function open(item: ApprovalRequest): void {
  void router.push(detailRoute(item.id));
}

function retry(): void {
  void query.refetch();
}

function clearSearch(): void {
  search.value = '';
  statusFilter.value = 'all';
}
</script>

<template>
  <div class="page approvals-page">
    <PageHeader
      :title="t('approvals.title')"
      :subtitle="t('approvals.subtitle', { pending: counts.pending, total: counts.all })"
    />

    <div class="approvals-card">
      <div class="approvals-toolbar">
        <SegmentedControl
          v-model="statusFilter"
          :options="statusOptions"
          :ariaLabel="t('approvals.tabs.label')"
          size="sm"
        />
        <div class="approvals-search">
          <label class="sr-only" for="approvals-search-input">
            {{ t('approvals.list.searchLabel') }}
          </label>
          <UiInput
            id="approvals-search-input"
            v-model="search"
            type="search"
            size="sm"
            :placeholder="t('approvals.list.searchPlaceholder')"
          >
            <template #prefix><AppIcon name="search" :size="15" /></template>
          </UiInput>
        </div>
      </div>

      <!-- Loading -->
      <div v-if="isInitialLoading" class="approvals-loading" role="status" aria-busy="true">
        <span class="sr-only">{{ t('approvals.list.loading') }}</span>
        <div v-for="index in 8" :key="index" class="approvals-loading__row" aria-hidden="true">
          <div class="skeleton approvals-loading__cell approvals-loading__cell--id" />
          <div class="skeleton approvals-loading__cell approvals-loading__cell--title" />
          <div class="skeleton approvals-loading__cell" />
          <div class="skeleton approvals-loading__cell" />
        </div>
      </div>

      <!-- Error -->
      <div v-else-if="isError && items.length === 0" class="approvals-state">
        <StateBlock
          tone="error"
          :title="t('approvals.list.errorTitle')"
          :description="t('approvals.list.errorDesc')"
        >
          <UiButton variant="secondary" @click="retry">
            <template #icon><AppIcon name="refresh" :size="15" /></template>
            {{ t('common.retry') }}
          </UiButton>
        </StateBlock>
      </div>

      <!-- Empty -->
      <div v-else-if="filtered.length === 0" class="approvals-state">
        <StateBlock
          tone="empty"
          :title="t('approvals.list.emptyTitle')"
          :description="t('approvals.list.emptyDesc')"
        >
          <UiButton variant="secondary" @click="clearSearch">
            <template #icon><AppIcon name="filter" :size="15" /></template>
            {{ t('common.clear') }}
          </UiButton>
        </StateBlock>
      </div>

      <!-- Table -->
      <UiTable v-else density="default" :bordered="false" class="approvals-table">
        <thead>
          <tr>
            <UiTableTh scope="col">{{ t('approvals.list.columns.id') }}</UiTableTh>
            <UiTableTh scope="col">{{ t('approvals.list.columns.title') }}</UiTableTh>
            <UiTableTh scope="col">{{ t('approvals.list.columns.requester') }}</UiTableTh>
            <UiTableTh scope="col">{{ t('approvals.list.columns.department') }}</UiTableTh>
            <UiTableTh scope="col" align="end" numeric>
              {{ t('approvals.list.columns.amount') }}
            </UiTableTh>
            <UiTableTh scope="col">{{ t('approvals.list.columns.status') }}</UiTableTh>
            <UiTableTh scope="col">{{ t('approvals.list.columns.priority') }}</UiTableTh>
            <UiTableTh scope="col">{{ t('approvals.list.columns.submittedAt') }}</UiTableTh>
            <UiTableTh scope="col" align="end">
              <span class="sr-only">{{ t('approvals.list.columns.open') }}</span>
            </UiTableTh>
          </tr>
        </thead>
        <tbody>
          <UiTableTr
            v-for="item in filtered"
            :key="item.id"
            clickable
            @click="open(item)"
          >
            <UiTableTd nowrap>
              <span class="mono approvals-id">{{ item.id }}</span>
            </UiTableTd>
            <UiTableTd>
              <RouterLink
                :to="detailRoute(item.id)"
                class="approvals-title"
                @click.stop
              >
                {{ item.title }}
              </RouterLink>
              <span class="approvals-type">{{ t(`approvals.type.${item.requestType}`) }}</span>
            </UiTableTd>
            <UiTableTd nowrap>{{ item.requester }}</UiTableTd>
            <UiTableTd nowrap>{{ t(`approvals.department.${item.department}`) }}</UiTableTd>
            <UiTableTd align="end" numeric nowrap>
              {{ fmt.currency(item.amount, item.currency) }}
            </UiTableTd>
            <UiTableTd nowrap>
              <UiBadge :tone="STATUS_TONE[item.status]" dot>
                {{ t(`approvals.status.${item.status}`) }}
              </UiBadge>
            </UiTableTd>
            <UiTableTd nowrap>
              <UiBadge :tone="PRIORITY_TONE[item.priority]" variant="outline">
                {{ t(`approvals.priority.${item.priority}`) }}
              </UiBadge>
            </UiTableTd>
            <UiTableTd nowrap>
              <span class="tabular approvals-date">{{ fmt.dateTime(item.submittedAt, 'short') }}</span>
            </UiTableTd>
            <UiTableTd align="end" nowrap>
              <UiButton
                variant="ghost"
                size="sm"
                icon-only
                :ariaLabel="`${t('approvals.list.columns.open')}: ${item.id}`"
                @click.stop="open(item)"
              >
                <AppIcon name="chevron-right" :size="16" />
              </UiButton>
            </UiTableTd>
          </UiTableTr>
        </tbody>
      </UiTable>
    </div>
  </div>
</template>

<style scoped>
.approvals-page {
  display: flex;
  flex-direction: column;
  gap: var(--layout-section-gap);
}

.approvals-card {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--card-border);
  border-radius: var(--card-radius);
  background-color: var(--card-bg);
  box-shadow: var(--card-shadow);
  overflow: hidden;
}

.approvals-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-3);
  border-bottom: 1px solid var(--color-border-subtle);
}

.approvals-search {
  flex: 0 1 320px;
  min-width: 200px;
}

.approvals-loading {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
}

.approvals-loading__row {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.approvals-loading__cell {
  width: 96px;
  height: 12px;
  flex: 0 0 auto;
}

.approvals-loading__cell--id {
  width: 120px;
}

.approvals-loading__cell--title {
  flex: 1 1 auto;
  width: auto;
}

.approvals-state {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-8) var(--space-4);
}

.approvals-state :deep(.state-block) {
  width: 100%;
  max-width: 520px;
}

.approvals-table :deep(tbody tr) {
  cursor: pointer;
}

.approvals-table :deep(td) {
  vertical-align: top;
}

.approvals-id {
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
}

.approvals-title {
  display: block;
  font-weight: var(--font-weight-medium);
  color: var(--color-text-primary);
  text-decoration: none;
}

.approvals-title:hover {
  color: var(--color-text-brand);
  text-decoration: underline;
}

.approvals-type {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--color-text-tertiary);
}

.approvals-date {
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
  white-space: nowrap;
}

@media (max-width: 720px) {
  .approvals-search {
    flex: 1 1 100%;
  }
}
</style>

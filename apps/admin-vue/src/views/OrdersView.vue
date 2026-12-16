<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { onClickOutside } from '@vueuse/core';
import {
  useTable,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type Row,
  type SortingState,
  type Updater,
} from '@tanstack/vue-table';
import { useVirtualizer, type VirtualItem } from '@tanstack/vue-virtual';
import {
  addToast,
  UiBadge,
  UiButton,
  UiInput,
  UiSelect,
  type SelectOption,
  type Tone,
} from '@showcase/ui-vue';
import AppIcon from '@/components/AppIcon.vue';
import OrderDrawer from '@/components/OrderDrawer.vue';
import PageHeader from '@/components/PageHeader.vue';
import PermissionButton from '@/components/PermissionButton.vue';
import SelectionCheckbox from '@/components/SelectionCheckbox.vue';
import StateBlock from '@/components/StateBlock.vue';
import { errorMessage } from '@/api/client';
import { useBulkActionMutation, useOrdersDatasetQuery } from '@/api/queries';
import type {
  BulkAction,
  BulkActionRequest,
  Order,
  OrderPriority,
  OrderStatus,
} from '@/api/types';
import {
  DEFAULT_COLUMN_VISIBILITY,
  getColumnMeta,
  ORDER_COLUMN_DESCRIPTORS,
  ORDER_COLUMNS,
  type OrderColumn,
  type OrdersColumnMeta,
} from '@/features/orders/columns';
import { isGridNavigationKey, nextRowIndex } from '@/features/orders/keyboard';
import { orderTableFeatures, type OrdersTableFeatures } from '@/features/orders/tableFeatures';
import {
  clearSelection as clearSelectionState,
  createSelection,
  explicitIds,
  isAllSelected,
  isPartiallySelected,
  isRowSelected,
  selectAll as selectAllRows,
  selectedCount as countSelectedRows,
  toggleAll as toggleAllRows,
  toggleRow as toggleRowSelection,
  type SelectionState,
} from '@/features/orders/selection';
import { useFormatters } from '@/i18n/format';
import { findOrderById } from '@/mocks/data/orders';
import { useRecentStore } from '@/stores/recent';

const ALL_FILTER = '__all__';
const ROW_HEIGHT = 40;
const FILTER_DEBOUNCE_MS = 180;
const FALLBACK_META: OrdersColumnMeta = { labelKey: 'orders.columns.id', width: 120 };

const STATUS_TONE: Record<OrderStatus, Tone> = {
  pending: 'warning',
  paid: 'info',
  shipped: 'brand',
  completed: 'success',
  refunded: 'danger',
  cancelled: 'neutral',
};

const PRIORITY_TONE: Record<OrderPriority, Tone> = {
  low: 'neutral',
  medium: 'info',
  high: 'danger',
};

interface HeaderCell {
  id: string;
  column: OrderColumn;
  labelKey: string;
  align: 'start' | 'end';
  mono: boolean;
  numeric: boolean;
  sortable: boolean;
  textFilter: { placeholderKey: string } | null;
  selectFilter: { options: SelectOption[] } | null;
}

interface RenderedRow {
  item: VirtualItem;
  row: Row<OrdersTableFeatures, Order>;
}

const { t } = useI18n();
const fmt = useFormatters();
const route = useRoute();
const router = useRouter();
const recent = useRecentStore();

/* ------------------------------------------------------------ table state */

const ordersQuery = useOrdersDatasetQuery();
const bulkMutation = useBulkActionMutation();

const orders = computed<Order[]>(() => ordersQuery.data.value ?? []);
const isInitialLoading = computed(() => ordersQuery.isPending.value && !ordersQuery.data.value);
const isError = computed(() => ordersQuery.status.value === 'error');

const sorting = ref<SortingState>([{ id: 'createdAt', desc: true }]);
const columnFilters = ref<ColumnFiltersState>([]);
const columnVisibility = ref<ColumnVisibilityState>({ ...DEFAULT_COLUMN_VISIBILITY });

function resolveUpdater<T>(updater: Updater<T>, current: T): T {
  return typeof updater === 'function' ? (updater as (old: T) => T)(current) : updater;
}

const tableState = computed(() => ({
  sorting: sorting.value,
  columnFilters: columnFilters.value,
  columnVisibility: columnVisibility.value,
}));

const table = useTable<OrdersTableFeatures, Order>({
  features: orderTableFeatures,
  columns: ORDER_COLUMNS,
  data: orders,
  getRowId: (row) => row.id,
  state: tableState,
  enableMultiSort: true,
  onSortingChange: (updater) => {
    sorting.value = resolveUpdater(updater, sorting.value);
  },
  onColumnFiltersChange: (updater) => {
    columnFilters.value = resolveUpdater(updater, columnFilters.value);
  },
  onColumnVisibilityChange: (updater) => {
    columnVisibility.value = resolveUpdater(updater, columnVisibility.value);
  },
});

const rows = computed(() => table.getRowModel().rows);
const rowCount = computed(() => rows.value.length);
const totalCount = computed(() => orders.value.length);
const activeFilterCount = computed(() => columnFilters.value.length);

const visibleColumns = computed<OrderColumn[]>(
  () => table.getVisibleLeafColumns() as OrderColumn[],
);

function columnMeta(column: OrderColumn): OrdersColumnMeta {
  return getColumnMeta(column) ?? FALLBACK_META;
}

const gridTemplate = computed(() =>
  visibleColumns.value.map((column) => `${columnMeta(column).width}px`).join(' '),
);
const gridWidth = computed(() =>
  visibleColumns.value.reduce((sum, column) => sum + columnMeta(column).width, 0),
);

function selectFilterOptions(meta: OrdersColumnMeta): SelectOption[] {
  const filter = meta.filter;
  if (!filter || filter.kind !== 'select') return [];
  return [
    { value: ALL_FILTER, label: t('orders.filter.all') },
    ...filter.options.map((option) => ({
      value: option,
      label: t(`${filter.labelPrefix}.${option}`),
    })),
  ];
}

const headerCells = computed<HeaderCell[]>(() =>
  visibleColumns.value.map((column) => {
    const meta = columnMeta(column);
    return {
      id: column.id,
      column,
      labelKey: meta.labelKey,
      align: meta.align ?? 'start',
      mono: meta.mono === true,
      numeric: meta.numeric === true,
      sortable: column.id !== 'select' && column.getCanSort(),
      textFilter:
        meta.filter?.kind === 'text' ? { placeholderKey: meta.filter.placeholderKey } : null,
      selectFilter:
        meta.filter?.kind === 'select' ? { options: selectFilterOptions(meta) } : null,
    };
  }),
);

const hideableDescriptors = ORDER_COLUMN_DESCRIPTORS.filter(
  (descriptor) => descriptor.meta.hideable !== false,
);

/* -------------------------------------------------------------- selection */

const selection = ref<SelectionState>(createSelection());
const selectedCount = computed(() => countSelectedRows(selection.value, rowCount.value));
const allSelected = computed(() => isAllSelected(selection.value, rowCount.value));
const partiallySelected = computed(() => isPartiallySelected(selection.value, rowCount.value));

function isSelected(orderId: string): boolean {
  return isRowSelected(selection.value, orderId);
}

function toggleRowById(orderId: string): void {
  selection.value = toggleRowSelection(selection.value, orderId, rowCount.value);
}

function toggleSelectAll(): void {
  selection.value = toggleAllRows(selection.value, rowCount.value);
}

function selectAllVisible(): void {
  selection.value = selectAllRows(rowCount.value);
}

function clearAllSelection(): void {
  selection.value = clearSelectionState();
}

/* ------------------------------------------------------------ column menu */

const columnsPanelOpen = ref(false);
const columnsPanelRef = ref<HTMLElement | null>(null);
onClickOutside(columnsPanelRef, () => {
  columnsPanelOpen.value = false;
});

function columnVisible(columnId: string): boolean {
  const column = table.getColumn(columnId) as OrderColumn | undefined;
  return column ? column.getIsVisible() : true;
}

function toggleColumnVisibility(columnId: string, visible: boolean): void {
  const column = table.getColumn(columnId) as OrderColumn | undefined;
  column?.toggleVisibility(visible);
}

function resetColumns(): void {
  table.setColumnVisibility({ ...DEFAULT_COLUMN_VISIBILITY });
}

/* ---------------------------------------------------------- column filters */

const filterDrafts = ref<Record<string, string>>({});
const filterTimers = new Map<string, ReturnType<typeof setTimeout>>();

function columnFilterValue(column: OrderColumn): string {
  const value = column.getFilterValue();
  return typeof value === 'string' ? value : '';
}

function textFilterModel(cellId: string): string {
  const draft = filterDrafts.value[cellId];
  if (draft !== undefined) return draft;
  const column = table.getColumn(cellId) as OrderColumn | undefined;
  return column ? columnFilterValue(column) : '';
}

function selectFilterModel(cellId: string): string {
  const column = table.getColumn(cellId) as OrderColumn | undefined;
  const value = column ? columnFilterValue(column) : '';
  return value === '' ? ALL_FILTER : value;
}

function applyTextFilter(columnId: string, value: string): void {
  const column = table.getColumn(columnId) as OrderColumn | undefined;
  if (!column) return;
  const trimmed = value.trim();
  column.setFilterValue(trimmed === '' ? undefined : trimmed);
}

function onTextFilterInput(columnId: string, value: string): void {
  filterDrafts.value = { ...filterDrafts.value, [columnId]: value };
  const existing = filterTimers.get(columnId);
  if (existing) clearTimeout(existing);
  filterTimers.set(
    columnId,
    setTimeout(() => {
      filterTimers.delete(columnId);
      applyTextFilter(columnId, value);
    }, FILTER_DEBOUNCE_MS),
  );
}

function onSelectFilterChange(columnId: string, value: string): void {
  const column = table.getColumn(columnId) as OrderColumn | undefined;
  if (!column) return;
  column.setFilterValue(value === ALL_FILTER ? undefined : value);
}

function clearFilters(): void {
  for (const timer of filterTimers.values()) clearTimeout(timer);
  filterTimers.clear();
  filterDrafts.value = {};
  columnFilters.value = [];
}

onBeforeUnmount(() => {
  for (const timer of filterTimers.values()) clearTimeout(timer);
  filterTimers.clear();
});

/* ----------------------------------------------------------- sorting / a11y */

function onSort(column: OrderColumn, event: MouseEvent): void {
  if (!column.getCanSort()) return;
  column.toggleSorting(undefined, event.shiftKey);
}

function sortDirection(column: OrderColumn): 'asc' | 'desc' | null {
  const sorted = column.getIsSorted();
  return sorted === false ? null : sorted;
}

function ariaSort(column: OrderColumn): 'ascending' | 'descending' | 'none' | undefined {
  if (!column.getCanSort()) return undefined;
  const direction = sortDirection(column);
  if (direction === 'asc') return 'ascending';
  if (direction === 'desc') return 'descending';
  return 'none';
}

/* ------------------------------------------------------------ virtualizer */

const scrollRef = ref<HTMLDivElement | null>(null);
const activeIndex = ref(-1);

const virtualizer = useVirtualizer(
  computed(() => ({
    count: rows.value.length,
    getScrollElement: () => scrollRef.value,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
    getItemKey: (index: number) => rows.value[index]?.id ?? index,
  })),
);

const virtualItems = computed(() => virtualizer.value.getVirtualItems());
const totalSize = computed(() => virtualizer.value.getTotalSize());

const renderedRows = computed<RenderedRow[]>(() => {
  const list = rows.value;
  return virtualItems.value.flatMap((item) => {
    const row = list[item.index];
    return row ? [{ item, row }] : [];
  });
});

const activeDescendant = computed<string | undefined>(() => {
  const index = activeIndex.value;
  const row = index >= 0 ? rows.value[index] : undefined;
  if (!row) return undefined;
  const rendered = virtualItems.value.some((item) => item.index === index);
  return rendered ? `order-row-${row.id}` : undefined;
});

function gridPageSize(): number {
  const height = scrollRef.value?.clientHeight ?? 0;
  const usable = height > 0 ? height : 640;
  return Math.max(1, Math.floor(usable / ROW_HEIGHT) - 1);
}

function moveActive(next: number | null): void {
  if (next === null) return;
  activeIndex.value = next;
  virtualizer.value.scrollToIndex(next, { align: 'auto' });
}

function onGridKeydown(event: KeyboardEvent): void {
  // Only handle keys when the grid surface itself owns focus; header inputs keep their own keys.
  if (event.target !== scrollRef.value) return;
  const count = rows.value.length;
  if (count === 0) return;

  if (isGridNavigationKey(event.key)) {
    event.preventDefault();
    if (activeIndex.value < 0) {
      if (event.key === 'End') moveActive(count - 1);
      else if (event.key === 'PageDown') moveActive(Math.min(count - 1, gridPageSize() - 1));
      else moveActive(0);
      return;
    }
    moveActive(nextRowIndex(activeIndex.value, event.key, count, gridPageSize()));
    return;
  }

  if (event.key === 'Enter') {
    const row = rows.value[activeIndex.value];
    if (row) {
      event.preventDefault();
      openOrder(row.original);
    }
  } else if (event.key === ' ') {
    const row = rows.value[activeIndex.value];
    if (row) {
      event.preventDefault();
      toggleRowById(row.id);
    }
  }
}

watch(columnFilters, () => {
  selection.value = clearSelectionState();
  activeIndex.value = -1;
  scrollRef.value?.scrollTo({ top: 0 });
});

watch(sorting, () => {
  activeIndex.value = -1;
  scrollRef.value?.scrollTo({ top: 0 });
});

/* ------------------------------------------------------------- cell values */

function statusTone(status: OrderStatus): Tone {
  return STATUS_TONE[status];
}

function priorityTone(priority: OrderPriority): Tone {
  return PRIORITY_TONE[priority];
}

function cellText(order: Order, columnId: string): string {
  switch (columnId) {
    case 'id':
      return order.id;
    case 'customer':
      return order.customer;
    case 'product':
      return order.product;
    case 'category':
      return t(`orders.category.${order.category}`);
    case 'region':
      return t(`orders.region.${order.region}`);
    case 'channel':
      return t(`orders.channel.${order.channel}`);
    case 'amount':
      return fmt.currency(order.amount, 'CNY');
    case 'createdAt':
      return fmt.dateTime(order.createdAt, 'short');
    case 'salesRep':
      return order.salesRep;
    case 'riskScore':
      return fmt.integer(order.riskScore);
    case 'paymentMethod':
      return t(`orders.payment.${order.paymentMethod}`);
    default:
      return '';
  }
}

/* ----------------------------------------------------------------- drawer */

const selectedOrderId = ref<string | null>(null);
const selectedOrder = computed<Order | null>(() => {
  const id = selectedOrderId.value;
  if (!id) return null;
  return findOrderById(orders.value, id) ?? null;
});

const drawerOpen = computed<boolean>({
  get: () => selectedOrderId.value !== null,
  set: (open) => {
    if (!open) closeOrder();
  },
});

function openOrder(order: Order): void {
  selectedOrderId.value = order.id;
  recent.remember('order', order.id, `/orders?order=${encodeURIComponent(order.id)}`);
  columnsPanelOpen.value = false;
  if (route.query.order !== order.id) {
    void router.replace({ query: { ...route.query, order: order.id } });
  }
}

function closeOrder(): void {
  selectedOrderId.value = null;
  if (route.query.order !== undefined) {
    const rest = { ...route.query };
    delete rest.order;
    void router.replace({ query: rest });
  }
}

function onRowClick(entry: RenderedRow): void {
  activeIndex.value = entry.item.index;
  openOrder(entry.row.original);
}

watch(
  () => route.query.order,
  (value) => {
    const id = typeof value === 'string' && value !== '' ? value : null;
    if (id === null) {
      if (selectedOrderId.value !== null) selectedOrderId.value = null;
      return;
    }
    if (id !== selectedOrderId.value) selectedOrderId.value = id;
  },
  { immediate: true },
);

/* ------------------------------------------------------------ bulk actions */

const pendingAction = ref<BulkAction | null>(null);
const bulkBusy = computed(() => pendingAction.value !== null);

function bulkBody(action: BulkAction, count: number): BulkActionRequest {
  if (selection.value.mode === 'exclude') {
    return { action, count, all: true };
  }
  return { action, count, ids: explicitIds(selection.value) };
}

async function runBulkAction(action: BulkAction): Promise<void> {
  const count = selectedCount.value;
  if (count === 0 || pendingAction.value) return;
  pendingAction.value = action;
  try {
    const result = await bulkMutation.mutateAsync(bulkBody(action, count));
    const isExport = action === 'export';
    addToast({
      title: t(isExport ? 'orders.toolbar.exportToastTitle' : 'orders.toolbar.refundToastTitle'),
      description: t(isExport ? 'orders.toolbar.exportToastDesc' : 'orders.toolbar.refundToastDesc', {
        count: fmt.integer(result.accepted),
        jobId: result.jobId,
      }),
      tone: 'success',
    });
    selection.value = clearSelectionState();
  } catch (error) {
    addToast({
      title: t('orders.toolbar.bulkErrorTitle'),
      description: t('orders.toolbar.bulkErrorDesc', { message: errorMessage(error) }),
      tone: 'danger',
    });
  } finally {
    pendingAction.value = null;
  }
}

async function onRefund(order: Order): Promise<void> {
  if (pendingAction.value) return;
  pendingAction.value = 'refund';
  try {
    await bulkMutation.mutateAsync({ action: 'refund', count: 1, ids: [order.id] });
    addToast({
      title: t('orders.drawer.actions.refundedToastTitle'),
      description: t('orders.drawer.actions.refundedToastDesc', { id: order.id }),
      tone: 'success',
    });
  } catch (error) {
    addToast({
      title: t('orders.toolbar.bulkErrorTitle'),
      description: t('orders.toolbar.bulkErrorDesc', { message: errorMessage(error) }),
      tone: 'danger',
    });
  } finally {
    pendingAction.value = null;
  }
}

function retry(): void {
  void ordersQuery.refetch();
}
</script>

<template>
  <div class="page orders-page">
    <PageHeader :title="t('orders.title')" :subtitle="t('orders.subtitle')" />

    <div class="orders-panel">
      <div class="orders-toolbar">
        <div class="orders-toolbar__left">
          <p v-if="isInitialLoading" class="orders-count" role="status">
            {{ t('orders.counts.loading') }}
          </p>
          <template v-else>
            <p class="orders-count tabular">
              {{ t('orders.counts.summary', { total: fmt.integer(totalCount), filtered: fmt.integer(rowCount) }) }}
            </p>
            <div v-if="selectedCount > 0" class="orders-selection">
              <span class="orders-selection__text tabular">
                {{
                  allSelected
                    ? t('orders.selection.allSelected', { count: fmt.integer(rowCount) })
                    : t('orders.selection.selected', { count: fmt.integer(selectedCount) })
                }}
              </span>
              <UiButton
                v-if="!allSelected"
                variant="ghost"
                size="sm"
                @click="selectAllVisible"
              >
                {{ t('orders.selection.selectAll', { count: fmt.integer(rowCount) }) }}
              </UiButton>
              <UiButton variant="ghost" size="sm" @click="clearAllSelection">
                <template #icon><AppIcon name="close" :size="13" /></template>
                {{ t('orders.selection.clear') }}
              </UiButton>
            </div>
            <UiButton
              v-if="activeFilterCount > 0"
              variant="ghost"
              size="sm"
              @click="clearFilters"
            >
              <template #icon><AppIcon name="filter" :size="14" /></template>
              {{ t('orders.filter.clear') }}
              <span class="orders-filter-count">{{ activeFilterCount }}</span>
            </UiButton>
          </template>
        </div>

        <div class="orders-toolbar__right">
          <div ref="columnsPanelRef" class="columns-menu">
            <UiButton
              variant="secondary"
              size="sm"
              aria-haspopup="true"
              :aria-expanded="columnsPanelOpen"
              @click="columnsPanelOpen = !columnsPanelOpen"
            >
              <template #icon><AppIcon name="columns" :size="15" /></template>
              {{ t('orders.toolbar.columns') }}
              <template #trailing><AppIcon name="chevron-down" :size="13" /></template>
            </UiButton>
            <div
              v-if="columnsPanelOpen"
              class="columns-menu__panel"
              role="group"
              :aria-label="t('orders.toolbar.columnsPanel')"
            >
              <label
                v-for="descriptor in hideableDescriptors"
                :key="descriptor.id"
                class="columns-menu__item"
              >
                <SelectionCheckbox
                  :checked="columnVisible(descriptor.id)"
                  @toggle="toggleColumnVisibility(descriptor.id, !columnVisible(descriptor.id))"
                />
                <span>{{ t(descriptor.meta.labelKey) }}</span>
              </label>
              <div class="columns-menu__footer">
                <UiButton variant="ghost" size="sm" @click="resetColumns">
                  <template #icon><AppIcon name="refresh" :size="13" /></template>
                  {{ t('orders.toolbar.resetColumns') }}
                </UiButton>
              </div>
            </div>
          </div>

          <PermissionButton
            permission="orders.export"
            variant="secondary"
            size="sm"
            :disabled="selectedCount === 0 || bulkBusy"
            :loading="pendingAction === 'export'"
            @click="runBulkAction('export')"
          >
            <template #icon><AppIcon name="download" :size="15" /></template>
            {{ t('orders.toolbar.export') }}
          </PermissionButton>
          <PermissionButton
            permission="orders.refund"
            variant="secondary"
            size="sm"
            :disabled="selectedCount === 0 || bulkBusy"
            :loading="pendingAction === 'refund'"
            @click="runBulkAction('refund')"
          >
            <template #icon><AppIcon name="refresh" :size="15" /></template>
            {{ t('orders.toolbar.refund') }}
          </PermissionButton>
        </div>
      </div>

      <!-- Loading -->
      <div v-if="isInitialLoading" class="orders-loading" role="status" aria-busy="true">
        <span class="sr-only">{{ t('orders.grid.loading') }}</span>
        <div class="orders-loading__head skeleton" aria-hidden="true" />
        <div v-for="index in 10" :key="index" class="orders-loading__row" aria-hidden="true">
          <div class="skeleton orders-loading__cell" />
          <div class="skeleton orders-loading__cell" />
          <div class="skeleton orders-loading__cell" />
          <div class="skeleton orders-loading__cell orders-loading__cell--wide" />
          <div class="skeleton orders-loading__cell" />
        </div>
      </div>

      <!-- Error -->
      <div v-else-if="isError && totalCount === 0" class="orders-state">
        <StateBlock
          tone="error"
          :title="t('orders.grid.errorTitle')"
          :description="t('orders.grid.errorDesc')"
        >
          <UiButton variant="secondary" @click="retry">
            <template #icon><AppIcon name="refresh" :size="15" /></template>
            {{ t('common.retry') }}
          </UiButton>
        </StateBlock>
      </div>

      <!-- Empty (no rows match filters) -->
      <div v-else-if="rowCount === 0" class="orders-state">
        <StateBlock
          tone="empty"
          :title="t('orders.grid.emptyTitle')"
          :description="t('orders.grid.emptyDesc')"
        >
          <UiButton variant="secondary" :disabled="activeFilterCount === 0" @click="clearFilters">
            <template #icon><AppIcon name="filter" :size="15" /></template>
            {{ t('orders.grid.clearFilters') }}
          </UiButton>
        </StateBlock>
      </div>

      <!-- Grid -->
      <div
        v-else
        ref="scrollRef"
        class="orders-scroll"
        role="grid"
        tabindex="0"
        :aria-label="t('orders.grid.ariaLabel', { total: fmt.integer(rowCount) })"
        :aria-rowcount="rowCount + 1"
        :aria-colcount="headerCells.length"
        :aria-activedescendant="activeDescendant"
        @keydown="onGridKeydown"
      >
        <div class="orders-inner" :style="{ minWidth: `${gridWidth}px` }">
          <div class="orders-head" role="row" :style="{ gridTemplateColumns: gridTemplate }">
            <div
              v-for="(cell, colIndex) in headerCells"
              :key="cell.id"
              class="orders-th"
              :class="[
                `is-${cell.align}`,
                { 'is-select': cell.id === 'select', 'is-numeric': cell.numeric },
              ]"
              role="columnheader"
              :aria-colindex="colIndex + 1"
              :aria-sort="cell.id === 'select' ? undefined : ariaSort(cell.column)"
            >
              <template v-if="cell.id === 'select'">
                <SelectionCheckbox
                  :checked="allSelected"
                  :indeterminate="partiallySelected"
                  :disabled="rowCount === 0"
                  :ariaLabel="t('orders.selection.selectAllAria')"
                  :title="t('orders.selection.headerHint')"
                  @toggle="toggleSelectAll"
                />
              </template>
              <template v-else>
                <button
                  type="button"
                  class="orders-th__sort"
                  :disabled="!cell.sortable"
                  :aria-label="t('orders.sortBy', { column: t(cell.labelKey) })"
                  @click="onSort(cell.column, $event)"
                >
                  <span class="orders-th__label truncate">{{ t(cell.labelKey) }}</span>
                  <AppIcon
                    v-if="sortDirection(cell.column) === 'asc'"
                    name="arrow-up"
                    :size="12"
                    class="orders-th__icon is-active"
                  />
                  <AppIcon
                    v-else-if="sortDirection(cell.column) === 'desc'"
                    name="arrow-down"
                    :size="12"
                    class="orders-th__icon is-active"
                  />
                  <AppIcon v-else name="sort" :size="12" class="orders-th__icon" />
                </button>

                <template v-if="cell.textFilter">
                  <label class="sr-only" :for="`orders-filter-${cell.id}`">
                    {{ t('orders.filter.by', { column: t(cell.labelKey) }) }}
                  </label>
                  <UiInput
                    :id="`orders-filter-${cell.id}`"
                    size="sm"
                    :model-value="textFilterModel(cell.id)"
                    :placeholder="t(cell.textFilter.placeholderKey)"
                    @update:model-value="onTextFilterInput(cell.id, $event)"
                  />
                </template>
                <UiSelect
                  v-else-if="cell.selectFilter"
                  size="sm"
                  :model-value="selectFilterModel(cell.id)"
                  :options="cell.selectFilter.options"
                  :placeholder="t('orders.filter.all')"
                  :ariaLabel="t('orders.filter.by', { column: t(cell.labelKey) })"
                  @update:model-value="onSelectFilterChange(cell.id, $event)"
                />
              </template>
            </div>
          </div>

          <div class="orders-body" :style="{ height: `${totalSize}px` }">
            <div
              v-for="entry in renderedRows"
              :id="`order-row-${entry.row.id}`"
              :key="entry.row.id"
              class="orders-row"
              :class="{
                'is-selected': isSelected(entry.row.original.id),
                'is-active': entry.item.index === activeIndex,
              }"
              role="row"
              :aria-rowindex="entry.item.index + 2"
              :aria-selected="isSelected(entry.row.original.id)"
              :style="{
                transform: `translateY(${entry.item.start}px)`,
                gridTemplateColumns: gridTemplate,
              }"
              @click="onRowClick(entry)"
            >
              <div
                v-for="(cell, colIndex) in headerCells"
                :key="cell.id"
                class="orders-cell"
                :class="[
                  `is-${cell.align}`,
                  {
                    'is-select': cell.id === 'select',
                    'is-numeric': cell.numeric,
                    'is-mono': cell.mono,
                  },
                ]"
                role="gridcell"
                :aria-colindex="colIndex + 1"
              >
                <span v-if="cell.id === 'select'" class="orders-cell__select" @click.stop>
                  <SelectionCheckbox
                    :checked="isSelected(entry.row.original.id)"
                    tabindex="-1"
                    :ariaLabel="t('orders.selection.selectRow', { id: entry.row.original.id })"
                    @toggle="toggleRowById(entry.row.original.id)"
                  />
                </span>
                <UiBadge
                  v-else-if="cell.id === 'status'"
                  :tone="statusTone(entry.row.original.status)"
                  dot
                >
                  {{ t(`orders.status.${entry.row.original.status}`) }}
                </UiBadge>
                <UiBadge
                  v-else-if="cell.id === 'priority'"
                  :tone="priorityTone(entry.row.original.priority)"
                  variant="outline"
                >
                  {{ t(`orders.priority.${entry.row.original.priority}`) }}
                </UiBadge>
                <span v-else class="truncate">{{ cellText(entry.row.original, cell.id) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="!isInitialLoading && rowCount > 0" class="orders-footer">
        <span class="orders-footer__hint">{{ t('orders.grid.keyboardHint') }}</span>
        <span v-if="selectedCount === 0" class="orders-footer__hint orders-footer__hint--muted">
          {{ t('orders.toolbar.selectedHint') }}
        </span>
      </div>
    </div>

    <OrderDrawer
      v-model:open="drawerOpen"
      :order="selectedOrder"
      :refunding="pendingAction === 'refund'"
      @refund="onRefund"
    />
  </div>
</template>

<style scoped>
.orders-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  height: 100%;
  min-height: 0;
}

.orders-panel {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  border: 1px solid var(--card-border);
  border-radius: var(--card-radius);
  background-color: var(--color-bg-surface);
  box-shadow: var(--card-shadow);
  overflow: hidden;
}

/* --------------------------------------------------------------- toolbar */

.orders-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2) var(--space-4);
  padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--color-border-subtle);
  background-color: var(--color-bg-surface);
}

.orders-toolbar__left,
.orders-toolbar__right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}

.orders-count {
  margin: 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
  white-space: nowrap;
}

.orders-selection {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  padding: 2px 4px 2px var(--space-2);
  border: 1px solid var(--color-border-brand);
  border-radius: var(--radius-full);
  background-color: var(--color-bg-brand-subtle);
}

.orders-selection__text {
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-brand);
  white-space: nowrap;
}

.orders-filter-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  margin-inline-start: 4px;
  padding: 0 4px;
  border-radius: var(--radius-full);
  background-color: var(--color-bg-brand-subtle);
  color: var(--color-text-brand);
  font-size: 10px;
  font-weight: var(--font-weight-semibold);
}

/* ----------------------------------------------------------- column menu */

.columns-menu {
  position: relative;
}

.columns-menu__panel {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: var(--z-dropdown, 40);
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 216px;
  max-height: 340px;
  padding: var(--space-2);
  border: 1px solid var(--color-border-default);
  border-radius: var(--radius-lg);
  background-color: var(--color-bg-raised);
  box-shadow: var(--shadow-lg);
  overflow-y: auto;
}

.columns-menu__item {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-sm);
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  cursor: pointer;
}

.columns-menu__item:hover {
  background-color: var(--color-action-ghost-bg-hover);
  color: var(--color-text-primary);
}

.columns-menu__footer {
  margin-top: var(--space-1);
  padding-top: var(--space-1);
  border-top: 1px solid var(--color-border-subtle);
}

/* -------------------------------------------------------------- states */

.orders-loading {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3);
  overflow: hidden;
}

.orders-loading__head {
  height: 56px;
  flex: 0 0 auto;
}

.orders-loading__row {
  display: flex;
  gap: var(--space-4);
  align-items: center;
  height: 40px;
}

.orders-loading__cell {
  height: 12px;
  width: 96px;
  flex: 0 0 auto;
}

.orders-loading__cell--wide {
  flex: 1 1 auto;
  width: auto;
}

.orders-state {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: center;
  padding: var(--space-6);
}

.orders-state :deep(.state-block) {
  width: 100%;
  max-width: 520px;
}

/* ---------------------------------------------------------------- grid */

.orders-scroll {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  outline: none;
}

.orders-scroll:focus-visible {
  box-shadow: inset 0 0 0 var(--focus-width) color-mix(in srgb, var(--focus-ring) 55%, transparent);
}

.orders-inner {
  position: relative;
  width: 100%;
}

.orders-head {
  position: sticky;
  top: 0;
  z-index: 2;
  display: grid;
  align-items: stretch;
  background-color: var(--table-header-bg);
  border-bottom: 1px solid var(--color-border-default);
}

.orders-th {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  min-width: 0;
  padding: 6px var(--table-cell-padding-x);
}

.orders-th.is-select,
.orders-cell.is-select {
  align-items: center;
  justify-content: center;
  padding-inline: 0;
}

.orders-th__sort {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--table-header-text);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
  letter-spacing: 0.01em;
  text-align: start;
  cursor: pointer;
}

.orders-th.is-end .orders-th__sort {
  justify-content: flex-end;
}

.orders-th__sort:hover:not(:disabled) {
  color: var(--color-text-primary);
}

.orders-th__sort:disabled {
  cursor: default;
}

.orders-th__sort:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: 2px;
  border-radius: var(--radius-sm);
}

.orders-th__label {
  min-width: 0;
  white-space: nowrap;
}

.orders-th__icon {
  color: var(--color-text-tertiary);
  opacity: 0.55;
}

.orders-th__icon.is-active {
  color: var(--color-text-brand);
  opacity: 1;
}

.orders-th :deep(.ui-input),
.orders-th :deep(.ui-select__trigger) {
  width: 100%;
}

.orders-body {
  position: relative;
  width: 100%;
}

.orders-row {
  position: absolute;
  top: 0;
  left: 0;
  display: grid;
  align-items: center;
  width: 100%;
  height: 40px;
  border-bottom: 1px solid var(--table-border);
  background-color: var(--color-bg-surface);
  font-size: var(--table-font-size);
  color: var(--color-text-primary);
  cursor: pointer;
  will-change: transform;
}

.orders-row:hover {
  background-color: var(--table-row-hover-bg);
}

.orders-row.is-selected {
  background-color: var(--table-row-selected-bg);
}

.orders-row.is-active {
  box-shadow: inset 0 0 0 1.5px var(--color-border-brand);
  z-index: 1;
}

.orders-cell {
  display: flex;
  align-items: center;
  min-width: 0;
  padding: 0 var(--table-cell-padding-x);
  overflow: hidden;
}

.orders-cell.is-end {
  justify-content: flex-end;
  text-align: end;
}

.orders-cell.is-numeric {
  font-variant-numeric: tabular-nums;
}

.orders-cell.is-mono {
  font-family: var(--font-family-mono);
  font-size: var(--font-size-xs);
}

.orders-cell__select {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* --------------------------------------------------------------- footer */

.orders-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: 6px var(--space-3);
  border-top: 1px solid var(--color-border-subtle);
  background-color: var(--color-bg-surface);
}

.orders-footer__hint {
  font-size: 11px;
  color: var(--color-text-tertiary);
}

.orders-footer__hint--muted {
  color: var(--color-text-tertiary);
  opacity: 0.8;
}

@media (max-width: 720px) {
  .orders-toolbar {
    padding: var(--space-2);
  }

  .orders-footer__hint:first-child {
    display: none;
  }
}
</style>

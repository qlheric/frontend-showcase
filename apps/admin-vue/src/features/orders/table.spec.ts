import { computed, defineComponent, h, nextTick, ref, type Ref } from 'vue';
import { mount } from '@vue/test-utils';
import {
  useTable,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type SortingState,
  type Updater,
  type VueTable,
} from '@tanstack/vue-table';
import { describe, expect, it } from 'vitest';
import type { Order } from '@/api/types';
import { generateOrders } from '@/mocks/data/orders';
import {
  DEFAULT_COLUMN_VISIBILITY,
  DEFAULT_HIDDEN_COLUMN_IDS,
  getColumnMeta,
  ORDER_COLUMN_DESCRIPTORS,
  ORDER_COLUMNS,
} from './columns';
import { orderTableFeatures, type OrdersTableFeatures } from './tableFeatures';

interface TableHarness {
  table: VueTable<OrdersTableFeatures, Order>;
}

interface MountOptions {
  sorting?: SortingState;
  columnFilters?: ColumnFiltersState;
  visibility?: ColumnVisibilityState;
  /** Optional external ref so a test can replace the dataset after mount. */
  rowsRef?: Ref<Order[]>;
}

function mountOrdersTable(rows: Order[], initial: MountOptions = {}) {
  const Harness = defineComponent({
    setup() {
      const data = initial.rowsRef ?? ref<Order[]>(rows);
      const sorting = ref<SortingState>(initial.sorting ?? []);
      const columnFilters = ref<ColumnFiltersState>(initial.columnFilters ?? []);
      const columnVisibility = ref<ColumnVisibilityState>(initial.visibility ?? {});
      const state = computed(() => ({
        sorting: sorting.value,
        columnFilters: columnFilters.value,
        columnVisibility: columnVisibility.value,
      }));
      const resolve = <T,>(updater: Updater<T>, current: T): T =>
        typeof updater === 'function' ? (updater as (old: T) => T)(current) : updater;

      const table = useTable<OrdersTableFeatures, Order>({
        features: orderTableFeatures,
        columns: ORDER_COLUMNS,
        data,
        getRowId: (row) => row.id,
        state,
        enableMultiSort: true,
        onSortingChange: (updater) => {
          sorting.value = resolve(updater, sorting.value);
        },
        onColumnFiltersChange: (updater) => {
          columnFilters.value = resolve(updater, columnFilters.value);
        },
        onColumnVisibilityChange: (updater) => {
          columnVisibility.value = resolve(updater, columnVisibility.value);
        },
      });
      return { table };
    },
    render() {
      return h('div');
    },
  });

  const wrapper = mount(Harness);
  const table = (wrapper.vm as unknown as TableHarness).table;
  return { wrapper, table };
}

const ROWS = generateOrders(400);

function requireColumn(table: VueTable<OrdersTableFeatures, Order>, id: string) {
  const column = table.getColumn(id);
  if (!column) throw new Error(`Missing column ${id}`);
  return column;
}

describe('orders columns', () => {
  it('declares metadata for every column and keeps selection non-hideable', () => {
    expect(ORDER_COLUMN_DESCRIPTORS.length).toBe(ORDER_COLUMNS.length);
    for (const descriptor of ORDER_COLUMN_DESCRIPTORS) {
      expect(descriptor.meta.labelKey).toMatch(/^orders\.columns\./);
      expect(descriptor.meta.width).toBeGreaterThan(0);
    }
    const select = ORDER_COLUMN_DESCRIPTORS.find((descriptor) => descriptor.id === 'select');
    expect(select?.meta.hideable).toBe(false);
    expect([...DEFAULT_HIDDEN_COLUMN_IDS].sort()).toEqual(['riskScore', 'salesRep']);
    expect(DEFAULT_COLUMN_VISIBILITY).toEqual({ salesRep: false, riskScore: false });
  });

  it('exposes metadata through getColumnMeta', () => {
    const { wrapper, table } = mountOrdersTable(ROWS.slice(0, 5));
    const amount = requireColumn(table, 'amount');
    expect(getColumnMeta(amount as never)?.align).toBe('end');
    expect(getColumnMeta(amount as never)?.numeric).toBe(true);
    wrapper.unmount();
  });
});

describe('orders table model', () => {
  it('sorts by amount descending by default config', async () => {
    const { wrapper, table } = mountOrdersTable(ROWS, { sorting: [{ id: 'amount', desc: true }] });
    await nextTick();
    const amounts = table.getRowModel().rows.map((row) => row.original.amount);
    expect(amounts).toHaveLength(ROWS.length);
    expect(amounts).toEqual([...amounts].sort((a, b) => b - a));
    wrapper.unmount();
  });

  it('toggles sorting through the column API (single and multi-sort)', async () => {
    const { wrapper, table } = mountOrdersTable(ROWS, { sorting: [{ id: 'amount', desc: true }] });
    await nextTick();

    const idColumn = requireColumn(table, 'id');
    idColumn.toggleSorting(false);
    await nextTick();
    expect(table.atoms.sorting.get()).toEqual([{ id: 'id', desc: false }]);

    const createdAt = requireColumn(table, 'createdAt');
    createdAt.toggleSorting(false, true);
    await nextTick();
    const multi = table.atoms.sorting.get();
    expect(multi).toHaveLength(2);
    expect(multi.map((entry) => entry.id)).toEqual(['id', 'createdAt']);
    wrapper.unmount();
  });

  it('filters rows by an exact value on a select column', async () => {
    const { wrapper, table } = mountOrdersTable(ROWS);
    await nextTick();
    const expected = ROWS.filter((row) => row.status === 'completed').length;

    requireColumn(table, 'status').setFilterValue('completed');
    await nextTick();

    const rows = table.getRowModel().rows;
    expect(rows).toHaveLength(expected);
    expect(new Set(rows.map((row) => row.original.status))).toEqual(new Set(['completed']));
    wrapper.unmount();
  });

  it('filters rows by substring on text columns', async () => {
    const { wrapper, table } = mountOrdersTable(ROWS);
    await nextTick();
    const needle = ROWS[0]!.customer.split(' ')[0]!.toLowerCase();
    const expected = ROWS.filter((row) => row.customer.toLowerCase().includes(needle)).length;

    requireColumn(table, 'customer').setFilterValue(needle);
    await nextTick();

    const rows = table.getRowModel().rows;
    expect(rows).toHaveLength(expected);
    expect(rows.every((row) => row.original.customer.toLowerCase().includes(needle))).toBe(true);
    wrapper.unmount();
  });

  it('combines multiple column filters and sorting', async () => {
    const { wrapper, table } = mountOrdersTable(ROWS, { sorting: [{ id: 'amount', desc: false }] });
    await nextTick();
    const expected = ROWS.filter((row) => row.status === 'paid' && row.priority === 'high');

    requireColumn(table, 'status').setFilterValue('paid');
    requireColumn(table, 'priority').setFilterValue('high');
    await nextTick();

    const rows = table.getRowModel().rows;
    expect(rows).toHaveLength(expected.length);
    expect(rows.every((row) => row.original.status === 'paid' && row.original.priority === 'high')).toBe(true);
    const amounts = rows.map((row) => row.original.amount);
    expect(amounts).toEqual([...amounts].sort((a, b) => a - b));
    wrapper.unmount();
  });

  it('treats clearing a filter as removing the constraint', async () => {
    const { wrapper, table } = mountOrdersTable(ROWS, {
      columnFilters: [{ id: 'region', value: 'overseas' }],
    });
    await nextTick();
    const filteredCount = table.getRowModel().rows.length;
    expect(filteredCount).toBeLessThan(ROWS.length);
    expect(filteredCount).toBe(ROWS.filter((row) => row.region === 'overseas').length);

    requireColumn(table, 'region').setFilterValue(undefined);
    await nextTick();
    expect(table.getRowModel().rows).toHaveLength(ROWS.length);
    wrapper.unmount();
  });

  it('hides columns by default and toggles visibility', async () => {
    const { wrapper, table } = mountOrdersTable(ROWS.slice(0, 5), {
      visibility: { ...DEFAULT_COLUMN_VISIBILITY },
    });
    await nextTick();

    const visibleIds = () => table.getVisibleLeafColumns().map((column) => column.id);
    expect(visibleIds()).not.toContain('salesRep');
    expect(visibleIds()).not.toContain('riskScore');
    expect(visibleIds()).toContain('customer');

    requireColumn(table, 'salesRep').toggleVisibility(true);
    await nextTick();
    expect(visibleIds()).toContain('salesRep');

    requireColumn(table, 'customer').toggleVisibility(false);
    await nextTick();
    expect(visibleIds()).not.toContain('customer');

    table.setColumnVisibility({ ...DEFAULT_COLUMN_VISIBILITY });
    await nextTick();
    expect(visibleIds()).not.toContain('salesRep');
    expect(visibleIds()).toContain('customer');
    wrapper.unmount();
  });

  it('prevents hiding the selection and order-id columns', () => {
    const { wrapper, table } = mountOrdersTable(ROWS.slice(0, 5));
    expect(requireColumn(table, 'select').getCanHide()).toBe(false);
    expect(requireColumn(table, 'id').getCanHide()).toBe(false);
    expect(requireColumn(table, 'product').getCanHide()).toBe(true);
    wrapper.unmount();
  });

  it('recomputes the row model when the dataset refill completes', async () => {
    const rowsRef = ref<Order[]>([]);
    const { wrapper, table } = mountOrdersTable([], { rowsRef });
    await nextTick();
    expect(table.getRowModel().rows).toHaveLength(0);

    rowsRef.value = generateOrders(60, 99);
    await nextTick();
    expect(table.getRowModel().rows).toHaveLength(60);
    wrapper.unmount();
  });
});

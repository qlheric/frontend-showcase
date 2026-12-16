import {
  createColumnHelper,
  filterFn_equalsString,
  filterFn_includesString,
  sortFn_alphanumeric,
  sortFn_basic,
  type Column,
  type ColumnVisibilityState,
} from '@tanstack/vue-table';
import {
  ORDER_CATEGORIES,
  ORDER_CHANNELS,
  ORDER_PRIORITIES,
  ORDER_REGIONS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  type Order,
} from '@/api/types';
import type { OrdersTableFeatures } from './tableFeatures';

export type OrderColumn = Column<OrdersTableFeatures, Order, unknown>;

export interface OrdersColumnMeta {
  labelKey: string;
  width: number;
  align?: 'start' | 'end';
  mono?: boolean;
  numeric?: boolean;
  hideable?: boolean;
  filter?:
    | { kind: 'text'; placeholderKey: string }
    | { kind: 'select'; options: readonly string[]; labelPrefix: string };
}

const columnHelper = createColumnHelper<OrdersTableFeatures, Order>();

export const ORDER_COLUMNS = columnHelper.columns([
  columnHelper.display({
    id: 'select',
    enableHiding: false,
    meta: {
      labelKey: 'orders.columns.select',
      width: 48,
      hideable: false,
    } satisfies OrdersColumnMeta,
  }),
  columnHelper.accessor('id', {
    enableHiding: false,
    sortFn: sortFn_alphanumeric,
    filterFn: filterFn_includesString,
    meta: {
      labelKey: 'orders.columns.id',
      width: 136,
      mono: true,
      hideable: false,
      filter: { kind: 'text', placeholderKey: 'orders.filter.idPlaceholder' },
    } satisfies OrdersColumnMeta,
  }),
  columnHelper.accessor('customer', {
    sortFn: sortFn_alphanumeric,
    filterFn: filterFn_includesString,
    meta: {
      labelKey: 'orders.columns.customer',
      width: 150,
      filter: { kind: 'text', placeholderKey: 'orders.filter.customerPlaceholder' },
    } satisfies OrdersColumnMeta,
  }),
  columnHelper.accessor('product', {
    sortFn: sortFn_alphanumeric,
    meta: { labelKey: 'orders.columns.product', width: 196 },
  }),
  columnHelper.accessor('category', {
    sortFn: sortFn_alphanumeric,
    filterFn: filterFn_equalsString,
    meta: {
      labelKey: 'orders.columns.category',
      width: 112,
      filter: { kind: 'select', options: ORDER_CATEGORIES, labelPrefix: 'orders.category' },
    } satisfies OrdersColumnMeta,
  }),
  columnHelper.accessor('region', {
    sortFn: sortFn_alphanumeric,
    filterFn: filterFn_equalsString,
    meta: {
      labelKey: 'orders.columns.region',
      width: 96,
      filter: { kind: 'select', options: ORDER_REGIONS, labelPrefix: 'orders.region' },
    } satisfies OrdersColumnMeta,
  }),
  columnHelper.accessor('channel', {
    sortFn: sortFn_alphanumeric,
    filterFn: filterFn_equalsString,
    meta: {
      labelKey: 'orders.columns.channel',
      width: 120,
      filter: { kind: 'select', options: ORDER_CHANNELS, labelPrefix: 'orders.channel' },
    } satisfies OrdersColumnMeta,
  }),
  columnHelper.accessor('amount', {
    sortFn: sortFn_basic,
    sortDescFirst: true,
    meta: {
      labelKey: 'orders.columns.amount',
      width: 118,
      align: 'end',
      numeric: true,
    } satisfies OrdersColumnMeta,
  }),
  columnHelper.accessor('status', {
    sortFn: sortFn_alphanumeric,
    filterFn: filterFn_equalsString,
    meta: {
      labelKey: 'orders.columns.status',
      width: 112,
      filter: { kind: 'select', options: ORDER_STATUSES, labelPrefix: 'orders.status' },
    } satisfies OrdersColumnMeta,
  }),
  columnHelper.accessor('priority', {
    sortFn: sortFn_alphanumeric,
    filterFn: filterFn_equalsString,
    meta: {
      labelKey: 'orders.columns.priority',
      width: 104,
      filter: { kind: 'select', options: ORDER_PRIORITIES, labelPrefix: 'orders.priority' },
    } satisfies OrdersColumnMeta,
  }),
  columnHelper.accessor('createdAt', {
    sortFn: sortFn_basic,
    sortDescFirst: true,
    meta: {
      labelKey: 'orders.columns.createdAt',
      width: 150,
      numeric: true,
    } satisfies OrdersColumnMeta,
  }),
  columnHelper.accessor('salesRep', {
    sortFn: sortFn_alphanumeric,
    meta: { labelKey: 'orders.columns.salesRep', width: 136 },
  }),
  columnHelper.accessor('riskScore', {
    sortFn: sortFn_basic,
    sortDescFirst: true,
    meta: {
      labelKey: 'orders.columns.riskScore',
      width: 104,
      align: 'end',
      numeric: true,
    } satisfies OrdersColumnMeta,
  }),
  columnHelper.accessor('paymentMethod', {
    sortFn: sortFn_alphanumeric,
    filterFn: filterFn_equalsString,
    meta: {
      labelKey: 'orders.columns.paymentMethod',
      width: 132,
      filter: { kind: 'select', options: PAYMENT_METHODS, labelPrefix: 'orders.payment' },
    } satisfies OrdersColumnMeta,
  }),
]);

/** Columns hidden by default so the column-visibility menu has something to toggle on first load. */
export const DEFAULT_COLUMN_VISIBILITY: ColumnVisibilityState = {
  salesRep: false,
  riskScore: false,
};

export interface OrderColumnDescriptor {
  id: string;
  meta: OrdersColumnMeta;
}

/** Ordered column metadata used for grid sizing, headers, and the column manager. */
export const ORDER_COLUMN_DESCRIPTORS: readonly OrderColumnDescriptor[] = ORDER_COLUMNS.flatMap(
  (column) => {
    // Accessor columns derive their id from `accessorKey`; only display columns declare `id`.
    const accessorKey = 'accessorKey' in column ? column.accessorKey : undefined;
    const id = column.id ?? (accessorKey !== undefined ? String(accessorKey) : undefined);
    const meta = column.meta as OrdersColumnMeta | undefined;
    return id && meta ? [{ id, meta }] : [];
  },
);

export function getColumnMeta(column: OrderColumn): OrdersColumnMeta | undefined {
  return column.columnDef.meta as OrdersColumnMeta | undefined;
}

export const DEFAULT_HIDDEN_COLUMN_IDS: readonly string[] = Object.keys(DEFAULT_COLUMN_VISIBILITY);

import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createSortedRowModel,
  rowSortingFeature,
  tableFeatures,
} from '@tanstack/vue-table';

/**
 * TanStack Table v9 feature registration for the orders grid.
 * Row-model slots are declared after the features they depend on.
 */
export const orderTableFeatures = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  columnVisibilityFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
});

export type OrdersTableFeatures = typeof orderTableFeatures;

/**
 * Compact row-selection model for the 100k-row grid.
 *
 * - `include` keeps explicit ids (normal checkbox clicks).
 * - `exclude` represents "all N rows selected, minus these ids" so select-all
 *   across the whole (filtered) dataset is O(1) instead of materialising 100k keys.
 *
 * Callers reset selection whenever the filtered dataset changes, so the model is
 * always relative to the current filtered row count.
 */
export type SelectionState =
  | { mode: 'include'; ids: ReadonlySet<string> }
  | { mode: 'exclude'; excluded: ReadonlySet<string> };

export function createSelection(): SelectionState {
  return { mode: 'include', ids: new Set<string>() };
}

export function isRowSelected(selection: SelectionState, id: string): boolean {
  return selection.mode === 'include' ? selection.ids.has(id) : !selection.excluded.has(id);
}

export function selectedCount(selection: SelectionState, total: number): number {
  if (total <= 0) return 0;
  if (selection.mode === 'include') return Math.min(selection.ids.size, total);
  return Math.max(0, total - selection.excluded.size);
}

export function isAllSelected(selection: SelectionState, total: number): boolean {
  return total > 0 && selectedCount(selection, total) === total;
}

export function isPartiallySelected(selection: SelectionState, total: number): boolean {
  const count = selectedCount(selection, total);
  return count > 0 && count < total;
}

export function selectAll(total: number): SelectionState {
  if (total <= 0) return createSelection();
  return { mode: 'exclude', excluded: new Set<string>() };
}

export function clearSelection(): SelectionState {
  return createSelection();
}

export function setRowSelected(
  selection: SelectionState,
  id: string,
  selected: boolean,
  total: number,
): SelectionState {
  if (selection.mode === 'include') {
    const has = selection.ids.has(id);
    if (selected === has) return selection;
    const ids = new Set(selection.ids);
    if (selected) ids.add(id);
    else ids.delete(id);
    return { mode: 'include', ids };
  }

  const excludedNow = selection.excluded.has(id);
  const isSelectedNow = !excludedNow;
  if (selected === isSelectedNow) return selection;
  const excluded = new Set(selection.excluded);
  if (selected) excluded.delete(id);
  else excluded.add(id);
  if (total > 0 && excluded.size >= total) return createSelection();
  return { mode: 'exclude', excluded };
}

export function toggleRow(selection: SelectionState, id: string, total: number): SelectionState {
  return setRowSelected(selection, id, !isRowSelected(selection, id), total);
}

export function toggleAll(selection: SelectionState, total: number): SelectionState {
  return isAllSelected(selection, total) ? clearSelection() : selectAll(total);
}

/** Ids for an explicit selection; returns undefined when "all rows" is selected. */
export function explicitIds(selection: SelectionState): string[] | undefined {
  if (selection.mode === 'exclude') return undefined;
  return [...selection.ids];
}

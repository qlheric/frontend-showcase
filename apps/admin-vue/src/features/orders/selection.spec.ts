import { describe, expect, it } from 'vitest';
import {
  clearSelection,
  createSelection,
  explicitIds,
  isAllSelected,
  isPartiallySelected,
  isRowSelected,
  selectAll,
  selectedCount,
  setRowSelected,
  toggleAll,
  toggleRow,
} from './selection';

describe('compact row selection', () => {
  it('starts empty', () => {
    const selection = createSelection();
    expect(selection).toEqual({ mode: 'include', ids: new Set() });
    expect(selectedCount(selection, 100)).toBe(0);
    expect(isAllSelected(selection, 100)).toBe(false);
    expect(isPartiallySelected(selection, 100)).toBe(false);
    expect(isRowSelected(selection, 'ORD-1')).toBe(false);
    expect(explicitIds(selection)).toEqual([]);
  });

  it('selects and deselects rows in include mode', () => {
    let selection = createSelection();
    selection = setRowSelected(selection, 'ORD-1', true, 10);
    selection = toggleRow(selection, 'ORD-2', 10);
    expect(selectedCount(selection, 10)).toBe(2);
    expect(isRowSelected(selection, 'ORD-1')).toBe(true);
    expect(isRowSelected(selection, 'ORD-2')).toBe(true);
    expect(isPartiallySelected(selection, 10)).toBe(true);
    expect(explicitIds(selection)?.sort()).toEqual(['ORD-1', 'ORD-2']);

    selection = toggleRow(selection, 'ORD-1', 10);
    expect(isRowSelected(selection, 'ORD-1')).toBe(false);
    expect(selectedCount(selection, 10)).toBe(1);
  });

  it('represents select-all across 100k rows in exclude mode without enumerating ids', () => {
    const selection = selectAll(100_000);
    expect(selection.mode).toBe('exclude');
    expect(explicitIds(selection)).toBeUndefined();
    expect(selectedCount(selection, 100_000)).toBe(100_000);
    expect(isAllSelected(selection, 100_000)).toBe(true);
    expect(isPartiallySelected(selection, 100_000)).toBe(false);
    expect(isRowSelected(selection, 'any-id')).toBe(true);
  });

  it('tracks exclusions relative to the filtered total', () => {
    let selection = selectAll(5);
    selection = toggleRow(selection, 'ORD-3', 5);
    expect(selection.mode).toBe('exclude');
    expect(isRowSelected(selection, 'ORD-3')).toBe(false);
    expect(isRowSelected(selection, 'ORD-4')).toBe(true);
    expect(selectedCount(selection, 5)).toBe(4);
    expect(isAllSelected(selection, 5)).toBe(false);
    expect(isPartiallySelected(selection, 5)).toBe(true);
    expect(explicitIds(selection)).toBeUndefined();
  });

  it('collapses back to an empty include selection when every excluded row is re-selected', () => {
    let selection = selectAll(3);
    selection = toggleRow(selection, 'a', 3);
    selection = toggleRow(selection, 'b', 3);
    selection = toggleRow(selection, 'c', 3);
    expect(selection).toEqual({ mode: 'include', ids: new Set() });
    expect(selectedCount(selection, 3)).toBe(0);
  });

  it('toggleAll selects everything and clears when already all-selected', () => {
    const all = toggleAll(createSelection(), 50);
    expect(all.mode).toBe('exclude');
    expect(isAllSelected(all, 50)).toBe(true);

    const cleared = toggleAll(all, 50);
    expect(cleared).toEqual({ mode: 'include', ids: new Set() });
    expect(selectedCount(cleared, 50)).toBe(0);
  });

  it('clamps counts to the filtered total', () => {
    let selection = createSelection();
    selection = setRowSelected(selection, 'a', true, 2);
    selection = setRowSelected(selection, 'b', true, 2);
    selection = setRowSelected(selection, 'c', true, 2);
    expect(selectedCount(selection, 2)).toBe(2);
    expect(isAllSelected(selection, 2)).toBe(true);
    expect(isPartiallySelected(selection, 2)).toBe(false);
  });

  it('handles an empty dataset safely', () => {
    expect(selectedCount(selectAll(0), 0)).toBe(0);
    expect(selectAll(0)).toEqual({ mode: 'include', ids: new Set() });
    expect(isAllSelected(selectAll(0), 0)).toBe(false);
    expect(isPartiallySelected(selectAll(0), 0)).toBe(false);
    expect(toggleAll(createSelection(), 0)).toEqual({ mode: 'include', ids: new Set() });
  });

  it('clearSelection resets to an empty include selection', () => {
    expect(clearSelection()).toEqual({ mode: 'include', ids: new Set() });
  });
});

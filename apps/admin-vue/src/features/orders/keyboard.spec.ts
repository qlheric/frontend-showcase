import { describe, expect, it } from 'vitest';
import { isGridNavigationKey, nextRowIndex } from './keyboard';

describe('grid keyboard navigation', () => {
  it('recognises navigation keys only', () => {
    for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp']) {
      expect(isGridNavigationKey(key)).toBe(true);
    }
    expect(isGridNavigationKey('Enter')).toBe(false);
    expect(isGridNavigationKey(' ')).toBe(false);
    expect(isGridNavigationKey('a')).toBe(false);
  });

  it('moves one row at a time and clamps at both ends', () => {
    expect(nextRowIndex(0, 'ArrowDown', 100, 10)).toBe(1);
    expect(nextRowIndex(5, 'ArrowDown', 100, 10)).toBe(6);
    expect(nextRowIndex(99, 'ArrowDown', 100, 10)).toBe(99);
    expect(nextRowIndex(1, 'ArrowUp', 100, 10)).toBe(0);
    expect(nextRowIndex(0, 'ArrowUp', 100, 10)).toBe(0);
  });

  it('jumps to the first and last row', () => {
    expect(nextRowIndex(42, 'Home', 100, 10)).toBe(0);
    expect(nextRowIndex(42, 'End', 100, 10)).toBe(99);
  });

  it('pages by pageSize rows and clamps', () => {
    expect(nextRowIndex(10, 'PageDown', 100, 10)).toBe(20);
    expect(nextRowIndex(95, 'PageDown', 100, 10)).toBe(99);
    expect(nextRowIndex(10, 'PageUp', 100, 10)).toBe(0);
    expect(nextRowIndex(0, 'PageUp', 100, 10)).toBe(0);
  });

  it('clamps out-of-range current indexes and normalises page size', () => {
    expect(nextRowIndex(-5, 'ArrowDown', 100, 10)).toBe(1);
    expect(nextRowIndex(500, 'ArrowUp', 100, 10)).toBe(98);
    expect(nextRowIndex(5, 'PageDown', 100, 0)).toBe(6);
    expect(nextRowIndex(5, 'PageDown', 100, -10)).toBe(6);
  });

  it('returns null for empty datasets or unknown keys', () => {
    expect(nextRowIndex(0, 'ArrowDown', 0, 10)).toBeNull();
    expect(nextRowIndex(0, 'ArrowDown', -3, 10)).toBeNull();
    expect(nextRowIndex(0, 'Enter', 100, 10)).toBeNull();
  });
});

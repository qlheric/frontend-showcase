import { describe, expect, it } from 'vitest';
import { nextActiveIndex } from './navigation';

describe('nextActiveIndex', () => {
  it('selects the first row on ArrowDown when nothing is active', () => {
    expect(nextActiveIndex(-1, 'ArrowDown', 10, 5)).toBe(0);
    expect(nextActiveIndex(-1, 'ArrowUp', 10, 5)).toBe(0);
  });

  it('moves and clamps within the row count', () => {
    expect(nextActiveIndex(0, 'ArrowDown', 3, 5)).toBe(1);
    expect(nextActiveIndex(2, 'ArrowDown', 3, 5)).toBe(2);
    expect(nextActiveIndex(1, 'ArrowUp', 3, 5)).toBe(0);
    expect(nextActiveIndex(0, 'ArrowUp', 3, 5)).toBe(0);
  });

  it('jumps to the ends with Home / End', () => {
    expect(nextActiveIndex(4, 'Home', 10, 5)).toBe(0);
    expect(nextActiveIndex(4, 'End', 10, 5)).toBe(9);
  });

  it('pages by pageSize and clamps', () => {
    expect(nextActiveIndex(0, 'PageDown', 10, 4)).toBe(4);
    expect(nextActiveIndex(8, 'PageDown', 10, 4)).toBe(9);
    expect(nextActiveIndex(9, 'PageUp', 10, 4)).toBe(5);
    expect(nextActiveIndex(2, 'PageUp', 10, 4)).toBe(0);
    expect(nextActiveIndex(-1, 'PageDown', 10, 4)).toBe(4);
  });

  it('returns null for non-navigation keys and empty lists', () => {
    expect(nextActiveIndex(0, 'Enter', 10, 5)).toBeNull();
    expect(nextActiveIndex(0, 'a', 10, 5)).toBeNull();
    expect(nextActiveIndex(0, 'ArrowDown', 0, 5)).toBeNull();
  });
});

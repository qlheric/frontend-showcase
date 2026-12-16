import { describe, expect, it } from 'vitest';
import { appendBounded, createRing } from './ring';

describe('createRing', () => {
  it('stores items in insertion order below capacity', () => {
    const ring = createRing<number>(4);
    ring.push(1);
    ring.push(2);
    expect(ring.size).toBe(2);
    expect(ring.toArray()).toEqual([1, 2]);
    expect(ring.last(1)).toEqual([2]);
  });

  it('drops the oldest items once full', () => {
    const ring = createRing<number>(3);
    for (const value of [1, 2, 3, 4, 5]) ring.push(value);
    expect(ring.size).toBe(3);
    expect(ring.capacity).toBe(3);
    expect(ring.toArray()).toEqual([3, 4, 5]);
    expect(ring.last(2)).toEqual([4, 5]);
    expect(ring.last(10)).toEqual([3, 4, 5]);
    expect(ring.last(0)).toEqual([]);
  });

  it('rejects invalid capacities', () => {
    expect(() => createRing(0)).toThrow();
    expect(() => createRing(Number.NaN)).toThrow();
  });
});

describe('appendBounded', () => {
  it('returns the same reference when nothing arrives', () => {
    const existing = [1, 2, 3];
    expect(appendBounded(existing, [], 5)).toBe(existing);
  });

  it('appends while under capacity', () => {
    expect(appendBounded([1, 2], [3], 5)).toEqual([1, 2, 3]);
  });

  it('drops the oldest entries when exceeding capacity', () => {
    expect(appendBounded([1, 2, 3], [4, 5], 4)).toEqual([2, 3, 4, 5]);
  });

  it('keeps only the newest tail when the incoming batch exceeds capacity', () => {
    expect(appendBounded([1], [2, 3, 4, 5], 3)).toEqual([3, 4, 5]);
  });
});

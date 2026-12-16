/** Fixed-capacity ring buffer: pushing past capacity drops the oldest item. */
export interface Ring<T> {
  push(item: T): void;
  toArray(): T[];
  /** Last `count` items in insertion order (oldest → newest). */
  last(count: number): T[];
  readonly size: number;
  readonly capacity: number;
}

export function createRing<T>(capacity: number): Ring<T> {
  if (!Number.isFinite(capacity) || capacity < 1) {
    throw new Error(`Ring capacity must be >= 1 (received ${capacity})`);
  }
  const limit = Math.floor(capacity);
  // Fixed capacity, pre-sized; slots stay `undefined` until written.
  const buffer: Array<T | undefined> = [];
  buffer.length = limit;
  let start = 0;
  let length = 0;

  return {
    push(item: T): void {
      const index = (start + length) % limit;
      buffer[index] = item;
      if (length < limit) length += 1;
      else start = (start + 1) % limit;
    },
    toArray(): T[] {
      const out: T[] = [];
      for (let i = 0; i < length; i += 1) out.push(buffer[(start + i) % limit] as T);
      return out;
    },
    last(count: number): T[] {
      const take = Math.min(Math.max(0, Math.floor(count)), length);
      const out: T[] = [];
      for (let i = length - take; i < length; i += 1) out.push(buffer[(start + i) % limit] as T);
      return out;
    },
    get size(): number {
      return length;
    },
    get capacity(): number {
      return limit;
    },
  };
}

/** Immutable bounded append used on the main thread to publish stream state. */
export function appendBounded<T>(
  existing: readonly T[],
  incoming: readonly T[],
  capacity: number,
): T[] {
  if (incoming.length === 0) return existing as T[];
  const limit = Math.max(1, Math.floor(capacity));
  if (incoming.length >= limit) return incoming.slice(incoming.length - limit);
  const overflow = existing.length + incoming.length - limit;
  const base = overflow > 0 ? existing.slice(overflow) : existing;
  return [...base, ...incoming];
}

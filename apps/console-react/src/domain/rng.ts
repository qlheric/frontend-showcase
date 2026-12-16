/**
 * Deterministic pseudo-random helpers. Everything the console generates must be
 * reproducible from a seed so tests and demos see identical data.
 */

/** FNV-1a 32-bit hash of a string. */
export function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Hash an arbitrary tuple of parts into a 32-bit seed. */
export function hashSeed(...parts: Array<string | number>): number {
  return hashString(parts.join('|'));
}

/** Mulberry32 PRNG: returns a function producing floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Weighted {
  weight: number;
}

/** Pick one item with probability proportional to `weight`. `r` is in [0, 1). */
export function pickWeighted<T extends Weighted>(items: readonly T[], r: number): T {
  if (items.length === 0) throw new Error('pickWeighted requires at least one item');
  const total = items.reduce((sum, item) => sum + Math.max(0, item.weight), 0);
  if (total <= 0) return items[0] as T;
  let cursor = Math.min(Math.max(r, 0), 0.999999999) * total;
  for (const item of items) {
    cursor -= Math.max(0, item.weight);
    if (cursor < 0) return item;
  }
  return items[items.length - 1] as T;
}

/** Random 16-char hex id derived from the generator function. */
export function randomTraceId(next: () => number): string {
  const a = Math.floor(next() * 0xffffffff) >>> 0;
  const b = Math.floor(next() * 0xffffffff) >>> 0;
  return `${a.toString(16).padStart(8, '0')}${b.toString(16).padStart(8, '0')}`;
}

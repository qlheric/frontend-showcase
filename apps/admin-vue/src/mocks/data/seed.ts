/**
 * Deterministic seed helpers shared by every mock dataset.
 * Nothing here reads the clock or Math.random, so every reload produces identical data.
 */

/** Fixed "now" for the demo dataset: 2026-12-15T09:30:00Z. */
export const DEMO_NOW = Date.UTC(2026, 11, 15, 9, 30, 0);

/** Mulberry32 — tiny, fast, deterministic PRNG returning floats in [0, 1). */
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

export function pick<T>(rng: () => number, items: readonly T[]): T {
  const value = items[Math.floor(rng() * items.length)];
  if (value === undefined) throw new Error('pick() called with an empty list');
  return value;
}

export function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

export function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export const DAY_MS = 24 * 60 * 60 * 1000;

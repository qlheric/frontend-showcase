/** Pure keyboard navigation for the virtualized orders grid. */
export type GridNavigationKey = 'ArrowDown' | 'ArrowUp' | 'Home' | 'End' | 'PageDown' | 'PageUp';

const NAV_KEYS: readonly string[] = ['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp'];

export function isGridNavigationKey(key: string): key is GridNavigationKey {
  return NAV_KEYS.includes(key);
}

/**
 * Returns the next active row index for a navigation key, or `null` when the
 * key is not a navigation key or there are no rows.
 */
export function nextRowIndex(
  current: number,
  key: string,
  count: number,
  pageSize: number,
): number | null {
  if (count <= 0) return null;
  const clamped = Math.min(Math.max(current, 0), count - 1);
  const page = Math.max(1, Math.floor(pageSize));

  switch (key) {
    case 'ArrowDown':
      return Math.min(count - 1, clamped + 1);
    case 'ArrowUp':
      return Math.max(0, clamped - 1);
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    case 'PageDown':
      return Math.min(count - 1, clamped + page);
    case 'PageUp':
      return Math.max(0, clamped - page);
    default:
      return null;
  }
}

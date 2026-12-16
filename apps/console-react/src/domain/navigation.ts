/** Pure keyboard navigation for the virtualized event grid. */

export type NavKey = 'ArrowDown' | 'ArrowUp' | 'Home' | 'End' | 'PageDown' | 'PageUp';

export const NAV_KEYS: readonly NavKey[] = [
  'ArrowDown',
  'ArrowUp',
  'Home',
  'End',
  'PageDown',
  'PageUp',
];

/**
 * Compute the next active row index.
 *
 * @param current Current index, or -1 when nothing is active yet.
 * @param key     Navigation key.
 * @param length  Number of rows currently rendered.
 * @param pageSize Rows moved by PageUp/PageDown.
 * @returns The next index, or null when the key is not a navigation key.
 */
export function nextActiveIndex(
  current: number,
  key: string,
  length: number,
  pageSize: number,
): number | null {
  if (length <= 0) return null;
  const page = Math.max(1, Math.floor(pageSize));
  switch (key) {
    case 'ArrowDown':
      return current < 0 ? 0 : Math.min(length - 1, current + 1);
    case 'ArrowUp':
      return current <= 0 ? 0 : current - 1;
    case 'Home':
      return 0;
    case 'End':
      return length - 1;
    case 'PageDown':
      return current < 0 ? Math.min(length - 1, page) : Math.min(length - 1, current + page);
    case 'PageUp':
      return current < 0 ? 0 : Math.max(0, current - page);
    default:
      return null;
  }
}

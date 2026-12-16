import { defineStore } from 'pinia';
import { ref } from 'vue';

export type RecentKind = 'route' | 'approval' | 'order';

export interface RecentItem {
  id: string;
  kind: RecentKind;
  /** Route name for `route`, approval code for `approval`, order id for `order`. */
  refId: string;
  to: string;
  at: number;
}

export const RECENT_STORAGE_KEY = 'showcase.admin.recent';
export const RECENT_LIMIT = 6;

function isRecentItem(value: unknown): value is RecentItem {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    (record.kind === 'route' || record.kind === 'approval' || record.kind === 'order') &&
    typeof record.refId === 'string' &&
    typeof record.to === 'string' &&
    typeof record.at === 'number'
  );
}

function readStored(): RecentItem[] {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isRecentItem).slice(0, RECENT_LIMIT) : [];
  } catch {
    return [];
  }
}

function persist(items: RecentItem[]): void {
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage failures.
  }
}

export const useRecentStore = defineStore('recent', () => {
  const items = ref<RecentItem[]>(readStored());

  function remember(kind: RecentKind, refId: string, to: string, at = Date.now()): void {
    const id = `${kind}:${refId}`;
    const next: RecentItem[] = [
      { id, kind, refId, to, at },
      ...items.value.filter((item) => item.id !== id),
    ].slice(0, RECENT_LIMIT);
    items.value = next;
    persist(next);
  }

  function clear(): void {
    items.value = [];
    persist([]);
  }

  return { items, remember, clear };
});

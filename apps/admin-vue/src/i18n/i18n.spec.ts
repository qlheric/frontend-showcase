import { beforeEach, describe, expect, it } from 'vitest';
import { isAppLocale, i18n, LOCALE_STORAGE_KEY, oppositeLocale, readStoredLocale } from './index';
import enUS from './locales/en-US';
import zhCN from './locales/zh-CN';

type MessageTree = { readonly [key: string]: string | MessageTree };

/** Flattens a locale tree into `[dotted key, raw message]` pairs. */
function flattenMessages(tree: MessageTree, prefix = ''): [string, string][] {
  const entries: [string, string][] = [];
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') entries.push([path, value]);
    else entries.push(...flattenMessages(value, path));
  }
  return entries;
}

const zhMessages = flattenMessages(zhCN as unknown as MessageTree);
const enMessages = flattenMessages(enUS as unknown as MessageTree);
const zhKeys = zhMessages.map(([key]) => key);
const enKeys = enMessages.map(([key]) => key);

const sourceFiles = import.meta.glob(['../**/*.vue', '../**/*.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function isUserFacingSource(path: string): boolean {
  return (
    !path.includes('/locales/') &&
    !path.endsWith('.spec.ts') &&
    !path.includes('/test/') &&
    !path.includes('/mocks/data/') &&
    !path.endsWith('icons.ts')
  );
}

const translationCallPattern = /\bt\(\s*'([A-Za-z0-9_.-]+)'/g;

beforeEach(() => {
  localStorage.clear();
  i18n.global.locale.value = 'zh-CN';
});

describe('locale messages', () => {
  it('keeps zh-CN and en-US key structures identical', () => {
    expect([...enKeys].sort()).toEqual([...zhKeys].sort());
  });

  it('has no empty translations', () => {
    // Check the raw messages: placeholder-only strings such as "{message}" format to ""
    // when interpolated without params, which is not an empty translation.
    for (const [key, value] of zhMessages) {
      expect(value.trim().length, `zh-CN ${key}`).toBeGreaterThan(0);
    }
    for (const [key, value] of enMessages) {
      expect(value.trim().length, `en-US ${key}`).toBeGreaterThan(0);
    }
  });

  it('resolves every literal t() key used in components and composables', () => {
    const missing: string[] = [];
    for (const [path, source] of Object.entries(sourceFiles)) {
      if (!isUserFacingSource(path)) continue;
      for (const match of source.matchAll(translationCallPattern)) {
        const key = match[1];
        if (!key) continue;
        if (!i18n.global.te(key, 'zh-CN') || !i18n.global.te(key, 'en-US')) {
          missing.push(`${path}: ${key}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});

describe('locale helpers', () => {
  it('validates and flips locales', () => {
    expect(isAppLocale('zh-CN')).toBe(true);
    expect(isAppLocale('en-US')).toBe(true);
    expect(isAppLocale('fr-FR')).toBe(false);
    expect(oppositeLocale('zh-CN')).toBe('en-US');
    expect(oppositeLocale('en-US')).toBe('zh-CN');
  });

  it('reads the stored locale and falls back to zh-CN', () => {
    expect(readStoredLocale()).toBe('zh-CN');
    localStorage.setItem(LOCALE_STORAGE_KEY, 'en-US');
    expect(readStoredLocale()).toBe('en-US');
    localStorage.setItem(LOCALE_STORAGE_KEY, 'invalid');
    expect(readStoredLocale()).toBe('zh-CN');
  });
});

describe('locale-aware formatting', () => {
  it('formats dates per locale', () => {
    const timestamp = new Date(Date.UTC(2026, 11, 15, 9, 30));

    i18n.global.locale.value = 'en-US';
    const en = i18n.global.d(timestamp, 'medium');

    i18n.global.locale.value = 'zh-CN';
    const zh = i18n.global.d(timestamp, 'medium');

    expect(en).toContain('Dec');
    expect(zh).toContain('2026');
    expect(zh).not.toBe(en);
  });

  it('formats numbers with grouping and compact notation', () => {
    i18n.global.locale.value = 'en-US';
    expect(i18n.global.n(1234567, 'integer')).toBe('1,234,567');
    expect(i18n.global.n(1234567, 'compact')).toMatch(/1\.2M/i);

    i18n.global.locale.value = 'zh-CN';
    expect(i18n.global.n(1234567, 'integer')).toBe('1,234,567');
    expect(i18n.global.n(0.1234, 'percent')).toBe('12.3%');
  });
});

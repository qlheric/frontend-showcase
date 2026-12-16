import { createI18n } from 'vue-i18n';
import enUS from './locales/en-US';
import zhCN from './locales/zh-CN';

export type AppLocale = 'zh-CN' | 'en-US';

export const SUPPORTED_LOCALES: readonly AppLocale[] = ['zh-CN', 'en-US'];
export const DEFAULT_LOCALE: AppLocale = 'zh-CN';
export const LOCALE_STORAGE_KEY = 'showcase.admin.locale';

export const datetimeFormats = {
  'zh-CN': {
    short: { year: 'numeric', month: '2-digit', day: '2-digit' },
    monthDay: { month: 'short', day: 'numeric' },
    month: { year: 'numeric', month: 'short' },
    medium: {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    },
    time: { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false },
  },
  'en-US': {
    short: { year: 'numeric', month: '2-digit', day: '2-digit' },
    monthDay: { month: 'short', day: 'numeric' },
    month: { year: 'numeric', month: 'short' },
    medium: {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    },
    time: { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false },
  },
} satisfies Record<AppLocale, Record<string, Intl.DateTimeFormatOptions>>;

export const numberFormats = {
  'zh-CN': {
    decimal: { maximumFractionDigits: 2 },
    integer: { maximumFractionDigits: 0 },
    compact: { notation: 'compact', maximumFractionDigits: 1 },
    percent: { style: 'percent', maximumFractionDigits: 1 },
    currency: { style: 'currency', currency: 'CNY', maximumFractionDigits: 2 },
  },
  'en-US': {
    decimal: { maximumFractionDigits: 2 },
    integer: { maximumFractionDigits: 0 },
    compact: { notation: 'compact', maximumFractionDigits: 1 },
    percent: { style: 'percent', maximumFractionDigits: 1 },
    currency: { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 2 },
  },
} satisfies Record<AppLocale, Record<string, Intl.NumberFormatOptions>>;

export function isAppLocale(value: unknown): value is AppLocale {
  return value === 'zh-CN' || value === 'en-US';
}

export function oppositeLocale(locale: AppLocale): AppLocale {
  return locale === 'zh-CN' ? 'en-US' : 'zh-CN';
}

export function readStoredLocale(): AppLocale {
  try {
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
    return isAppLocale(stored) ? stored : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

export const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: readStoredLocale(),
  fallbackLocale: 'en-US',
  messages: {
    'zh-CN': zhCN,
    'en-US': enUS,
  },
  datetimeFormats,
  numberFormats,
});

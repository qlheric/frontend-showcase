import { useI18n } from 'vue-i18n';
import type { AppLocale } from './index';

export type NumberFormatName = 'decimal' | 'integer' | 'compact' | 'percent' | 'currency';
export type DateFormatName = 'short' | 'monthDay' | 'month' | 'medium' | 'time';

export type CurrencyCode = 'CNY' | 'USD' | 'EUR';

/**
 * Locale-aware formatting helpers built on vue-i18n's `n()` / `d()`.
 * Multi-currency values use Intl with the active vue-i18n locale because
 * vue-i18n number formats are bound to a single currency per format name.
 */
export function useFormatters() {
  const { n, d, locale } = useI18n({ useScope: 'global' });

  function toDate(value: number | string | Date): Date {
    return value instanceof Date ? value : new Date(value);
  }

  function number(value: number, format: NumberFormatName = 'decimal'): string {
    return n(value, format);
  }

  function integer(value: number): string {
    return n(value, 'integer');
  }

  function compact(value: number): string {
    return n(value, 'compact');
  }

  function percent(ratio: number): string {
    return n(ratio, 'percent');
  }

  function dateTime(value: number | string | Date, format: DateFormatName = 'medium'): string {
    return d(toDate(value), format);
  }

  function currency(value: number, code: CurrencyCode = 'CNY'): string {
    const resolved = locale.value as AppLocale;
    return new Intl.NumberFormat(resolved, {
      style: 'currency',
      currency: code,
      currencyDisplay: resolved === 'zh-CN' ? 'symbol' : 'narrowSymbol',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }

  return { number, integer, compact, percent, dateTime, currency };
}

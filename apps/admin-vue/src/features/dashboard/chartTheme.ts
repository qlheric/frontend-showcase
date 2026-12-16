import { computed, type ComputedRef } from 'vue';
import { useUiStore } from '@/stores/ui';

export interface ChartTheme {
  series: string[];
  textPrimary: string;
  textTertiary: string;
  gridLine: string;
  bgRaised: string;
  borderDefault: string;
}

/**
 * Canvas charts cannot consume CSS custom properties directly, so the resolved
 * token values are read from the document at runtime. Fallbacks only apply in
 * non-browser environments (unit tests, SSR).
 */
const FALLBACK: ChartTheme = {
  series: ['#7b88ff', '#1795d0', '#22a06b', '#e08a00', '#dc3a3f', '#9fabff'],
  textPrimary: '#f6f8fb',
  textTertiary: '#8f9db3',
  gridLine: '#262f3f',
  bgRaised: '#171d29',
  borderDefault: '#3a4558',
};

function readToken(name: string, fallback: string): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

export function readChartTheme(): ChartTheme {
  return {
    series: [1, 2, 3, 4, 5, 6].map((index) =>
      readToken(`--color-chart-${index}`, FALLBACK.series[index - 1]!),
    ),
    textPrimary: readToken('--color-text-primary', FALLBACK.textPrimary),
    textTertiary: readToken('--color-text-tertiary', FALLBACK.textTertiary),
    gridLine: readToken('--color-border-subtle', FALLBACK.gridLine),
    bgRaised: readToken('--color-bg-raised', FALLBACK.bgRaised),
    borderDefault: readToken('--color-border-default', FALLBACK.borderDefault),
  };
}

/** Reactive chart theme: re-reads tokens whenever the active theme changes. */
export function useChartTheme(): ComputedRef<ChartTheme> {
  const ui = useUiStore();
  return computed(() => {
    void ui.theme;
    return readChartTheme();
  });
}

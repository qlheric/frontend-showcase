/**
 * ECharts palette resolved from the design tokens. ECharts paints to canvas
 * and cannot read CSS variables, so the live values are sampled once per theme
 * change from computed styles and passed into the option builders.
 */

export interface ChartPalette {
  brand: string;
  brandStrong: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  border: string;
  surface: string;
  raised: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  series: string[];
  fontFamily: string;
  monoFamily: string;
}

/** Dark-theme token values; used before mount and in non-DOM environments. */
export const FALLBACK_PALETTE: ChartPalette = {
  brand: '#7b88ff',
  brandStrong: '#5a66f5',
  textPrimary: '#f6f8fb',
  textSecondary: '#b9c4d4',
  textTertiary: '#8f9db3',
  border: '#262f3f',
  surface: '#0d111a',
  raised: '#171d29',
  success: '#22a06b',
  warning: '#e08a00',
  danger: '#dc3a3f',
  info: '#1795d0',
  series: ['#7b88ff', '#86cdf2', '#7fd9b0', '#ffd07a', '#f5a3a3', '#c3ccff', '#1795d0', '#b9c4d4'],
  fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
  monoFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
};

export function readChartPalette(element?: Element | null): ChartPalette {
  const target = element ?? (typeof document !== 'undefined' ? document.documentElement : null);
  if (!target || typeof getComputedStyle !== 'function') return FALLBACK_PALETTE;
  const styles = getComputedStyle(target);
  const read = (name: string, fallback: string): string => {
    const value = styles.getPropertyValue(name).trim();
    return value || fallback;
  };
  return {
    brand: read('--color-brand-400', FALLBACK_PALETTE.brand),
    brandStrong: read('--color-brand-500', FALLBACK_PALETTE.brandStrong),
    textPrimary: read('--color-text-primary', FALLBACK_PALETTE.textPrimary),
    textSecondary: read('--color-text-secondary', FALLBACK_PALETTE.textSecondary),
    textTertiary: read('--color-text-tertiary', FALLBACK_PALETTE.textTertiary),
    border: read('--color-border-subtle', FALLBACK_PALETTE.border),
    surface: read('--color-bg-surface', FALLBACK_PALETTE.surface),
    raised: read('--color-bg-raised', FALLBACK_PALETTE.raised),
    success: read('--color-solid-success-bg', FALLBACK_PALETTE.success),
    warning: read('--color-solid-warning-bg', FALLBACK_PALETTE.warning),
    danger: read('--color-solid-danger-bg', FALLBACK_PALETTE.danger),
    info: read('--color-solid-info-bg', FALLBACK_PALETTE.info),
    series: FALLBACK_PALETTE.series.map((fallback, index) =>
      read(`--color-chart-${index + 1}`, fallback),
    ),
    fontFamily: read('--font-family-sans', FALLBACK_PALETTE.fontFamily),
    monoFamily: read('--font-family-mono', FALLBACK_PALETTE.monoFamily),
  };
}

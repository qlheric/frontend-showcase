import { useEffect, useState } from 'react';
import { readChartPalette, type ChartPalette } from './palette';

/**
 * Live token palette for ECharts. Re-reads computed styles whenever the theme
 * attribute on <html> changes (the MutationObserver fires after the attribute
 * is applied, so the CSS variables are already resolved).
 */
export function useChartPalette(): ChartPalette {
  const [palette, setPalette] = useState<ChartPalette>(() => readChartPalette());

  useEffect(() => {
    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
    const refresh = (): void => setPalette(readChartPalette());
    refresh();
    const observer = new MutationObserver(refresh);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class', 'style'],
    });
    return () => observer.disconnect();
  }, []);

  return palette;
}

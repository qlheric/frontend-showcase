import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption } from 'echarts/core';

echarts.use([LineChart, BarChart, GridComponent, TooltipComponent, CanvasRenderer]);

export interface ChartClick {
  componentType?: string;
  seriesId?: string;
  seriesName?: string;
  name?: string;
  dataIndex?: number;
}

export interface ChartPanelProps {
  option: EChartsCoreOption;
  ariaLabel: string;
  className?: string;
  onClick?: (event: ChartClick) => void;
}

/**
 * Thin ECharts host: tree-shaken core, ResizeObserver for container-query and
 * density changes, and a stable click bridge. Rendering is canvas-based, so the
 * host exposes an `aria-label` summary and every chart has a keyboard-driven
 * equivalent in the ScopeBar / table.
 */
export function ChartPanel({ option, ariaLabel, className, onClick }: ChartPanelProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.EChartsType | null>(null);
  const clickRef = useRef(onClick);
  clickRef.current = onClick;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    // Environments without a 2D canvas (headless DOMs, restricted webviews)
    // keep the accessible host element and simply skip ECharts initialisation.
    let has2dContext = false;
    try {
      const probe = document.createElement('canvas');
      has2dContext = typeof probe.getContext === 'function' && probe.getContext('2d') !== null;
    } catch {
      has2dContext = false;
    }
    if (!has2dContext) return;

    let chart: echarts.EChartsType;
    try {
      chart = echarts.init(host, undefined, { renderer: 'canvas' });
    } catch {
      return;
    }
    chartRef.current = chart;

    chart.on('click', (params) => {
      clickRef.current?.(params as unknown as ChartClick);
    });

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        if (!chart.isDisposed()) chart.resize();
      });
      observer.observe(host);
    }
    const handleWindowResize = (): void => {
      if (!chart.isDisposed()) chart.resize();
    };
    window.addEventListener('resize', handleWindowResize);

    return () => {
      window.removeEventListener('resize', handleWindowResize);
      observer?.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || chart.isDisposed()) return;
    try {
      chart.setOption(option);
    } catch {
      // Ignore transient option errors while the first frames are arriving.
    }
  }, [option]);

  return (
    <div className={className ? `chart ${className}` : 'chart'}>
      <div ref={hostRef} className="chart__host" role="img" aria-label={ariaLabel} />
    </div>
  );
}

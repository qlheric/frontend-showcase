import type { EChartsCoreOption } from 'echarts/core';
import { formatAxisTime, formatPercent } from '@/domain/format';
import type { Selection } from '@/domain/linkage';
import type { RegionBar, ServiceBar, ServiceTrendModel } from '@/domain/selectors';
import { formatMetricValue } from '@/domain/selectors';
import type { ChartPalette } from './palette';

/**
 * Pure ECharts option builders. They take plain view models + a resolved token
 * palette, so they can be unit-tested without a canvas.
 */

export function seriesColor(palette: ChartPalette, paletteIndex: number): string {
  const index = (Math.max(1, paletteIndex) - 1) % palette.series.length;
  return palette.series[index] ?? palette.brand;
}

function baseTooltip(palette: ChartPalette): Record<string, unknown> {
  return {
    backgroundColor: palette.raised,
    borderColor: palette.border,
    borderWidth: 1,
    padding: [8, 10],
    confine: true,
    transitionDuration: 0.12,
    textStyle: { color: palette.textPrimary, fontSize: 12, fontFamily: palette.fontFamily },
    extraCssText: 'border-radius:8px;box-shadow:none;',
  };
}

function baseTextStyle(palette: ChartPalette): Record<string, unknown> {
  return { fontFamily: palette.fontFamily, color: palette.textSecondary };
}

/** Service trend: one line per service, filtered by the region selection. */
export function buildTrendOption(
  model: ServiceTrendModel,
  palette: ChartPalette,
  selection: Selection,
  animate: boolean,
): EChartsCoreOption {
  const metric = model.metric;
  const labels = model.times.map((time) => formatAxisTime(time));

  const valueFormatter = (value: unknown): string =>
    formatMetricValue(metric, typeof value === 'number' ? value : Number(value));

  const axisFormatter = (value: number): string => {
    if (metric === 'errorRate') return `${(value * 100).toFixed(1)}%`;
    if (metric === 'p95') return `${Math.round(value)}`;
    return `${Math.round(value)}`;
  };

  const series = model.series.map((entry) => {
    const color = seriesColor(palette, entry.paletteIndex);
    const selected = selection.service === entry.id;
    const dimmed = selection.service !== null && !selected;
    return {
      id: entry.id,
      name: entry.name,
      type: 'line',
      smooth: 0.3,
      smoothMonotone: 'x',
      showSymbol: false,
      symbol: 'circle',
      symbolSize: 7,
      triggerLineEvent: true,
      cursor: 'pointer',
      z: selected ? 5 : 2,
      lineStyle: { width: selected ? 2.6 : 1.7, color, opacity: dimmed ? 0.2 : 0.95 },
      itemStyle: { color, opacity: dimmed ? 0.35 : 1 },
      areaStyle: { color, opacity: dimmed ? 0.015 : selected ? 0.2 : 0.06 },
      emphasis: { focus: 'series', lineStyle: { width: 2.6, opacity: 1 } },
      blur: { lineStyle: { opacity: 0.2 }, areaStyle: { opacity: 0.02 } },
      tooltip: { valueFormatter },
      data: entry.values,
    };
  });

  return {
    animation: animate,
    animationDuration: 280,
    animationDurationUpdate: 220,
    animationEasingUpdate: 'cubicOut',
    backgroundColor: 'transparent',
    textStyle: baseTextStyle(palette),
    grid: { left: 4, right: 14, top: 16, bottom: 4, containLabel: true },
    tooltip: {
      ...baseTooltip(palette),
      trigger: 'axis',
      axisPointer: {
        type: 'line',
        lineStyle: { color: palette.border, width: 1, type: 'dashed' },
      },
      order: 'valueDesc',
    },
    xAxis: {
      type: 'category',
      data: labels,
      boundaryGap: false,
      axisLine: { lineStyle: { color: palette.border } },
      axisTick: { show: false },
      axisLabel: {
        color: palette.textTertiary,
        fontSize: 10,
        fontFamily: palette.monoFamily,
        margin: 10,
        hideOverlap: true,
      },
    },
    yAxis: {
      type: 'value',
      min: 0,
      splitNumber: 3,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: palette.textTertiary,
        fontSize: 10,
        fontFamily: palette.monoFamily,
        formatter: axisFormatter,
      },
      splitLine: { lineStyle: { color: palette.border, opacity: 0.6, type: 'dashed' } },
    },
    series,
  };
}

function levelColor(level: RegionBar['level'], palette: ChartPalette): string {
  if (level === 'crit') return palette.danger;
  if (level === 'warn') return palette.warning;
  return palette.brand;
}

function regionTooltip(bar: RegionBar): string {
  return [
    `<div style="font-weight:600;margin-bottom:4px">${bar.name}</div>`,
    `<div>P95 延迟：${Math.round(bar.p95)} ms</div>`,
    `<div>错误率：${formatPercent(bar.errorRate, 2)} · 吞吐：${Math.round(bar.throughput)}/s</div>`,
    `<div style="opacity:.72">${bar.count} 个事件 · 均值 ${Math.round(bar.avgLatency)} ms</div>`,
  ].join('');
}

/** Region latency bars: filtered by service selection, region selection dims the rest. */
export function buildRegionOption(
  bars: readonly RegionBar[],
  palette: ChartPalette,
  animate: boolean,
): EChartsCoreOption {
  const data = bars.map((bar) => ({
    value: Math.round(bar.p95 * 10) / 10,
    itemStyle: {
      color: levelColor(bar.level, palette),
      opacity: bar.dimmed ? 0.22 : 1,
      borderRadius: [0, 4, 4, 0],
    },
    label: {
      show: true,
      position: 'right' as const,
      distance: 6,
      color: bar.dimmed ? palette.textTertiary : bar.selected ? palette.textPrimary : palette.textSecondary,
      fontSize: 11,
      fontFamily: palette.monoFamily,
      fontWeight: bar.selected ? ('bold' as const) : ('normal' as const),
      formatter: `${Math.round(bar.p95)} ms`,
    },
  }));

  return {
    animation: animate,
    animationDuration: 260,
    animationDurationUpdate: 200,
    animationEasingUpdate: 'cubicOut',
    backgroundColor: 'transparent',
    textStyle: baseTextStyle(palette),
    grid: { left: 4, right: 58, top: 8, bottom: 4, containLabel: true },
    tooltip: {
      ...baseTooltip(palette),
      trigger: 'item',
      formatter: (params: { dataIndex?: number }) => {
        const bar = bars[params.dataIndex ?? -1];
        return bar ? regionTooltip(bar) : '';
      },
    },
    xAxis: {
      type: 'value',
      min: 0,
      splitNumber: 3,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: palette.textTertiary,
        fontSize: 10,
        fontFamily: palette.monoFamily,
        formatter: (value: number) => `${Math.round(value)}`,
      },
      splitLine: { lineStyle: { color: palette.border, opacity: 0.55, type: 'dashed' } },
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: bars.map((bar) => bar.short),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: palette.textSecondary, fontSize: 11, margin: 10 },
    },
    series: [
      {
        id: 'region-p95',
        name: 'P95 延迟',
        type: 'bar',
        barMaxWidth: 16,
        cursor: 'pointer',
        emphasis: { itemStyle: { opacity: 1 } },
        data,
      },
    ],
  };
}

function serviceTooltip(bar: ServiceBar): string {
  return [
    `<div style="font-weight:600;margin-bottom:4px">${bar.name} <span style="opacity:.6">${bar.code}</span></div>`,
    `<div>${bar.count} 个事件 · 错误率 ${formatPercent(bar.errorRate, 2)}</div>`,
    `<div>正常 ${bar.ok} · 降级 ${bar.degraded} · 错误 ${bar.error}</div>`,
    `<div style="opacity:.72">P95 ${Math.round(bar.p95)} ms</div>`,
  ].join('');
}

/** Service health: 100% stacked rows of ok / degraded / error, filtered by region. */
export function buildServiceOption(
  bars: readonly ServiceBar[],
  palette: ChartPalette,
  animate: boolean,
): EChartsCoreOption {
  const opacityFor = (bar: ServiceBar): number => (bar.dimmed ? 0.2 : 1);
  const share = (value: number): number => Math.round(value * 1000) / 10;

  const series = [
    {
      id: 'svc-ok',
      name: '正常',
      type: 'bar',
      stack: 'health',
      barMaxWidth: 14,
      cursor: 'pointer',
      itemStyle: { color: seriesColor(palette, 1), borderRadius: [4, 0, 0, 4] },
      emphasis: { focus: 'series' },
      data: bars.map((bar) => ({ value: share(bar.okShare), itemStyle: { opacity: opacityFor(bar) } })),
    },
    {
      id: 'svc-degraded',
      name: '降级',
      type: 'bar',
      stack: 'health',
      barMaxWidth: 14,
      cursor: 'pointer',
      itemStyle: { color: palette.warning, borderRadius: [0, 0, 0, 0] },
      emphasis: { focus: 'series' },
      data: bars.map((bar) => ({ value: share(bar.degradedShare), itemStyle: { opacity: opacityFor(bar) } })),
    },
    {
      id: 'svc-error',
      name: '错误',
      type: 'bar',
      stack: 'health',
      barMaxWidth: 14,
      cursor: 'pointer',
      itemStyle: { color: palette.danger, borderRadius: [0, 4, 4, 0] },
      emphasis: { focus: 'series' },
      data: bars.map((bar) => ({ value: share(bar.errorShare), itemStyle: { opacity: opacityFor(bar) } })),
    },
  ];

  return {
    animation: animate,
    animationDuration: 260,
    animationDurationUpdate: 200,
    animationEasingUpdate: 'cubicOut',
    backgroundColor: 'transparent',
    textStyle: baseTextStyle(palette),
    grid: { left: 4, right: 12, top: 6, bottom: 4, containLabel: true },
    tooltip: {
      ...baseTooltip(palette),
      trigger: 'item',
      formatter: (params: { dataIndex?: number }) => {
        const bar = bars[params.dataIndex ?? -1];
        return bar ? serviceTooltip(bar) : '';
      },
    },
    xAxis: {
      type: 'value',
      min: 0,
      max: 100,
      splitNumber: 4,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: palette.textTertiary,
        fontSize: 10,
        fontFamily: palette.monoFamily,
        formatter: (value: number) => `${Math.round(value)}%`,
      },
      splitLine: { lineStyle: { color: palette.border, opacity: 0.55, type: 'dashed' } },
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: bars.map((bar) => bar.name),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: palette.textSecondary, fontSize: 11, margin: 10 },
    },
    series,
  };
}

import type { BreakdownSlice, OrderCategory, TrendPoint } from '@/api/types';
import type { EChartsCoreOption } from '@/lib/echarts';
import type { ChartTheme } from './chartTheme';

export interface TrendOptionInput {
  trend: TrendPoint[];
  labels: string[];
  theme: ChartTheme;
  formatValue: (value: number) => string;
  formatAxis: (value: number) => string;
  seriesNames: { current: string; previous: string };
}

export function buildTrendOption(input: TrendOptionInput): EChartsCoreOption {
  const { trend, labels, theme, formatValue, formatAxis, seriesNames } = input;
  return {
    animationDuration: 450,
    grid: { left: 6, right: 10, top: 14, bottom: 4, containLabel: true },
    tooltip: {
      trigger: 'axis',
      backgroundColor: theme.bgRaised,
      borderColor: theme.borderDefault,
      borderWidth: 1,
      padding: [8, 12],
      textStyle: { color: theme.textPrimary, fontSize: 12 },
      axisPointer: { type: 'line', lineStyle: { color: theme.borderDefault } },
      valueFormatter: (value: unknown) => formatValue(Number(value)),
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: labels,
      axisLine: { lineStyle: { color: theme.gridLine } },
      axisTick: { show: false },
      axisLabel: { color: theme.textTertiary, fontSize: 11, hideOverlap: true },
    },
    yAxis: {
      type: 'value',
      splitNumber: 4,
      axisLabel: {
        color: theme.textTertiary,
        fontSize: 11,
        formatter: (value: number) => formatAxis(value),
      },
      splitLine: { lineStyle: { color: theme.gridLine, type: 'dashed' } },
    },
    series: [
      {
        name: seriesNames.current,
        type: 'line',
        smooth: 0.35,
        showSymbol: false,
        symbol: 'circle',
        symbolSize: 7,
        emphasis: { focus: 'series' },
        data: trend.map((point) => point.current),
        lineStyle: { width: 2.5, color: theme.series[0] },
        itemStyle: { color: theme.series[0] },
        areaStyle: { color: theme.series[0], opacity: 0.14 },
      },
      {
        name: seriesNames.previous,
        type: 'line',
        smooth: 0.35,
        showSymbol: false,
        symbol: 'circle',
        symbolSize: 6,
        emphasis: { focus: 'series' },
        data: trend.map((point) => point.previous),
        lineStyle: { width: 1.75, type: 'dashed', color: theme.series[5] },
        itemStyle: { color: theme.series[5] },
      },
    ],
  };
}

export interface BreakdownOptionInput {
  slices: BreakdownSlice[];
  labels: Record<OrderCategory, string>;
  theme: ChartTheme;
  formatValue: (value: number) => string;
}

export function buildBreakdownOption(input: BreakdownOptionInput): EChartsCoreOption {
  const { slices, labels, theme, formatValue } = input;
  return {
    animationDuration: 450,
    tooltip: {
      trigger: 'item',
      backgroundColor: theme.bgRaised,
      borderColor: theme.borderDefault,
      borderWidth: 1,
      padding: [8, 12],
      textStyle: { color: theme.textPrimary, fontSize: 12 },
      valueFormatter: (value: unknown) => formatValue(Number(value)),
    },
    series: [
      {
        type: 'pie',
        radius: ['60%', '84%'],
        center: ['50%', '50%'],
        padAngle: 2,
        itemStyle: { borderRadius: 6, borderColor: theme.bgRaised, borderWidth: 2 },
        label: { show: false },
        labelLine: { show: false },
        emphasis: { scale: true, scaleSize: 4 },
        data: slices.map((slice, index) => ({
          name: labels[slice.key],
          value: slice.value,
          itemStyle: { color: theme.series[index % theme.series.length] },
        })),
      },
    ],
  };
}

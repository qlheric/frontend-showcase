import { describe, expect, it } from 'vitest';
import { THRESHOLDS, REGIONS } from '@/domain/catalog';
import { emptySelection } from '@/domain/linkage';
import { buildRegionBars, buildServiceBars, type ServiceTrendModel } from '@/domain/selectors';
import { TEST_SERVICES, buildCellsFrame } from '@/test/factories';
import { buildRegionOption, buildServiceOption, buildTrendOption, seriesColor } from './options';
import { FALLBACK_PALETTE, type ChartPalette } from './palette';
import { buildSparklineGeometry } from './sparkline';

const palette: ChartPalette = FALLBACK_PALETTE;

const CELLS = {
  'gateway|east': { count: 20, error: 1, ok: 19, degraded: 0, avgLatency: 40, p95: 80 },
  'gateway|eu': { count: 10, error: 0, ok: 10, degraded: 0, avgLatency: 100, p95: 200 },
  'ledger|east': { count: 10, error: 2, ok: 8, degraded: 0, avgLatency: 60, p95: 120 },
};
const frame = buildCellsFrame(1, CELLS);

const trendModel: ServiceTrendModel = {
  metric: 'throughput',
  times: [1000, 1500, 2000],
  series: [
    { id: 'gateway', name: 'API 网关', code: 'GW', paletteIndex: 1, values: [60, 62, 58] },
    { id: 'ledger', name: '账本引擎', code: 'LG', paletteIndex: 3, values: [20, 21, 19] },
  ],
};

interface LooseSeries {
  id: string;
  name: string;
  type: string;
  lineStyle?: { width: number; opacity: number; color: string };
  itemStyle?: { color?: string; opacity?: number };
  areaStyle?: { opacity: number };
  data: unknown[];
  tooltip?: { valueFormatter: (value: unknown) => string };
}

interface LooseOption {
  animation: boolean;
  series: LooseSeries[];
  xAxis: { data: string[] };
  tooltip: { formatter?: (params: { dataIndex?: number }) => string };
}

function loose(option: unknown): LooseOption {
  return option as LooseOption;
}

describe('buildTrendOption', () => {
  it('maps one line series per service with token colours', () => {
    const option = loose(buildTrendOption(trendModel, palette, emptySelection, true));
    expect(option.animation).toBe(true);
    expect(option.series).toHaveLength(2);
    expect(option.series[0]).toMatchObject({ id: 'gateway', name: 'API 网关', type: 'line' });
    expect(option.series[0]?.lineStyle?.color).toBe(seriesColor(palette, 1));
    expect(option.series[0]?.data).toEqual([60, 62, 58]);
    expect(option.xAxis.data).toHaveLength(3);
    expect(option.series[0]?.tooltip?.valueFormatter(60)).toBe('60 事件/秒');
  });

  it('dims unselected services and highlights the selected one', () => {
    const option = loose(
      buildTrendOption(trendModel, palette, { service: 'ledger', region: null }, false),
    );
    expect(option.animation).toBe(false);
    expect(option.series[0]?.lineStyle?.opacity).toBe(0.2);
    expect(option.series[0]?.areaStyle?.opacity).toBeLessThan(0.05);
    expect(option.series[1]?.lineStyle?.opacity).toBe(0.95);
    expect(option.series[1]?.lineStyle?.width).toBe(2.6);
  });

  it('formats tooltip values per metric', () => {
    const errorModel: ServiceTrendModel = { ...trendModel, metric: 'errorRate' };
    const errorOption = loose(buildTrendOption(errorModel, palette, emptySelection, true));
    expect(errorOption.series[0]?.tooltip?.valueFormatter(0.075)).toBe('7.50%');
    const p95Option = loose(
      buildTrendOption({ ...trendModel, metric: 'p95' }, palette, emptySelection, true),
    );
    expect(p95Option.series[0]?.tooltip?.valueFormatter(128.4)).toBe('128 ms');
  });
});

describe('buildRegionOption', () => {
  it('colours bars by health level and dims unselected regions', () => {
    const bars = buildRegionBars(frame, { service: null, region: 'east' }, THRESHOLDS, REGIONS);
    const option = loose(buildRegionOption(bars, palette, true));
    const data = option.series[0]?.data as Array<{
      value: number;
      itemStyle: { color: string; opacity: number };
      label: { formatter: string };
    }>;
    expect(data).toHaveLength(REGIONS.length);
    expect(data[0]?.value).toBe(93.3); // east p95: (80*20 + 120*10) / 30
    expect(data[0]?.itemStyle.opacity).toBe(1);
    expect(data[1]?.itemStyle.opacity).toBe(0.22);
    expect(data[0]?.label.formatter).toContain('ms');
    expect(option.tooltip.formatter?.({ dataIndex: 0 })).toContain('华东');
  });

  it('uses warning and danger tokens for threshold breaches', () => {
    const bars = buildRegionBars(
      frame,
      emptySelection,
      { ...THRESHOLDS, p95WarnMs: 60, p95CritMs: 100 },
      REGIONS,
    );
    const option = loose(buildRegionOption(bars, palette, false));
    const data = option.series[0]?.data as Array<{ itemStyle: { color: string } }>;
    const eastIndex = bars.findIndex((bar) => bar.id === 'east');
    const euIndex = bars.findIndex((bar) => bar.id === 'eu');
    expect(data[eastIndex]?.itemStyle.color).toBe(palette.warning); // 93.3 → warn
    expect(data[euIndex]?.itemStyle.color).toBe(palette.danger); // 200 → crit
    expect(option.animation).toBe(false);
  });
});

describe('buildServiceOption', () => {
  it('builds three stacked share series that sum to 100 and dims others', () => {
    const bars = buildServiceBars(frame, { service: 'gateway', region: null }, THRESHOLDS, TEST_SERVICES);
    const option = loose(buildServiceOption(bars, palette, true));
    expect(option.series.map((series) => series.id)).toEqual(['svc-ok', 'svc-degraded', 'svc-error']);
    const ok = option.series[0]?.data as Array<{ value: number; itemStyle: { opacity: number } }>;
    const degraded = option.series[1]?.data as Array<{ value: number }>;
    const error = option.series[2]?.data as Array<{ value: number }>;
    expect(ok).toHaveLength(2);
    expect(ok[0]?.value + degraded[0]!.value + error[0]!.value).toBeCloseTo(100, 0);
    expect(ok[0]?.itemStyle.opacity).toBe(1);
    expect(ok[1]?.itemStyle.opacity).toBe(0.2);
    expect(option.tooltip.formatter?.({ dataIndex: 1 })).toContain('账本引擎');
  });
});

describe('buildSparklineGeometry', () => {
  it('returns empty geometry for empty input', () => {
    expect(buildSparklineGeometry([], 96, 28)).toEqual({ line: '', area: '' });
  });

  it('spans the full width and closes the area path', () => {
    const geometry = buildSparklineGeometry([10, 20, 15], 100, 20, 2);
    expect(geometry.line.startsWith('M2.00 ')).toBe(true);
    expect(geometry.line).toContain('L98.00 ');
    expect(geometry.line.split('L')).toHaveLength(3);
    expect(geometry.area.endsWith('Z')).toBe(true);
    expect(geometry.area.startsWith(geometry.line)).toBe(true);
    // highest value maps to the top padding, lowest to the bottom padding
    const ys = [...geometry.line.matchAll(/([0-9.]+) ([0-9.]+)/g)].map((match) => Number(match[2]));
    expect(ys[1]).toBe(2);
    expect(ys[0]).toBe(18);
  });

  it('draws a flat series on the mid line and handles a single point', () => {
    const flat = buildSparklineGeometry([5, 5, 5], 100, 20, 2);
    expect(flat.line).toBe('M2.00 10.00 L50.00 10.00 L98.00 10.00');
    const single = buildSparklineGeometry([5], 100, 20, 2);
    expect(single.line).toBe('M50.00 10.00');
    expect(single.area).toBe('M50.00 10.00 L50.00 18.00 Z');
  });
});

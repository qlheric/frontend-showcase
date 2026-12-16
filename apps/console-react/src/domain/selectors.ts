import { formatLatency, formatPercent, formatRate } from './format';
import { alertMatches, eventMatches, sliceFrame, type FrameSlice, type Selection } from './linkage';
import type {
  Alert,
  Frame,
  RegionDef,
  ServiceDef,
  StreamEvent,
  Thresholds,
} from './types';

/** Pure view-model builders shared by the panels. No DOM, no React. */

export type ChartMetric = 'throughput' | 'errorRate' | 'p95';

export const METRICS: readonly { id: ChartMetric; label: string; hint: string }[] = [
  { id: 'throughput', label: '吞吐', hint: '每个服务在时间窗内的事件速率（事件/秒）' },
  { id: 'errorRate', label: '错误率', hint: '每个服务在时间窗内的失败请求占比' },
  { id: 'p95', label: 'P95 延迟', hint: '每个服务在时间窗内的 95 分位延迟（毫秒）' },
];

/** Frames covered by KPI sparklines and deltas (30 × 500 ms = 15 s). */
export const KPI_WINDOW = 30;
/** Frames rendered in the trend chart (100 × 500 ms = 50 s). */
export const TREND_WINDOW = 100;
export const ALERT_WINDOW_MS = 60_000;
export const TABLE_LIMIT = 400;
export const FEED_LIMIT = 40;

export function formatMetricValue(metric: ChartMetric, value: number): string {
  if (metric === 'throughput') return `${formatRate(value)} 事件/秒`;
  if (metric === 'errorRate') return formatPercent(value, 2);
  return formatLatency(value);
}

export type KpiId = 'throughput' | 'errorRate' | 'p95' | 'alerts';
export type KpiTone = 'neutral' | 'warning' | 'danger';

export interface KpiDatum {
  id: KpiId;
  label: string;
  hint: string;
  /** Raw value in domain units (rate, ratio, ms, count). */
  value: number;
  /** Value rendered large in the tile (without unit). */
  display: string;
  unit: string;
  /** Relative ratio for `pct`, percentage points for `pp`; null when unknown. */
  delta: number | null;
  deltaUnit: 'pct' | 'pp';
  tone: KpiTone;
  trend: number[];
  /** Extra context shown next to the delta chip. */
  footnote: string;
}

export interface AlertCounts {
  total: number;
  critical: number;
  warning: number;
}

/** Count warning + critical alerts inside the trailing window at `cursorTs`. */
export function countActiveAlerts(
  alerts: readonly Alert[],
  selection: Selection,
  cursorTs: number | null,
  windowMs = ALERT_WINDOW_MS,
): AlertCounts {
  const counts: AlertCounts = { total: 0, critical: 0, warning: 0 };
  if (cursorTs === null) return counts;
  const from = cursorTs - windowMs;
  for (const alert of alerts) {
    if (alert.severity === 'info') continue;
    if (alert.ts > cursorTs || alert.ts < from) continue;
    if (!alertMatches(alert, selection)) continue;
    counts.total += 1;
    if (alert.severity === 'critical') counts.critical += 1;
    else counts.warning += 1;
  }
  return counts;
}

export interface KpiModelInput {
  frames: readonly Frame[];
  cursorIndex: number;
  selection: Selection;
  thresholds: Thresholds;
  expectedRate: number;
  alerts: readonly Alert[];
}

export function buildKpiModel(input: KpiModelInput): KpiDatum[] {
  const { frames, cursorIndex, selection, thresholds, expectedRate, alerts } = input;

  let slices: FrameSlice[] = [];
  let windowFrames: Frame[] = [];
  if (frames.length > 0 && cursorIndex >= 0) {
    const end = Math.min(cursorIndex, frames.length - 1);
    const start = Math.max(0, end - KPI_WINDOW + 1);
    windowFrames = frames.slice(start, end + 1);
    slices = windowFrames.map((frame) => sliceFrame(frame, selection));
  }

  const current = slices[slices.length - 1] ?? null;
  const previousIndex = slices.length - 1 - 10;
  const previous = previousIndex >= 0 ? slices[previousIndex] ?? null : null;
  const cursorTs = current ? (windowFrames[windowFrames.length - 1] as Frame).t : null;

  const alertCounts = countActiveAlerts(alerts, selection, cursorTs);
  const alertTrend = windowFrames.map((frame) => {
    let count = 0;
    for (const alert of alerts) {
      if (alert.severity === 'info') continue;
      if (alert.frameSeq !== frame.seq) continue;
      if (!alertMatches(alert, selection)) continue;
      count += 1;
    }
    return count;
  });

  const throughput = current ? current.throughput : 0;
  const errorRate = current ? current.errorRate : 0;
  const p95 = current ? current.latency.p95 : 0;

  const dropLimit = expectedRate * (1 - thresholds.throughputDropRatio);

  return [
    {
      id: 'throughput',
      label: '吞吐量',
      hint: `当前 ${Math.round(expectedRate)} 事件/秒 基线下，最近 500 ms 桶内的事件速率。`,
      value: throughput,
      display: formatRate(throughput),
      unit: '事件/秒',
      delta: previous && previous.throughput > 0 ? (throughput - previous.throughput) / previous.throughput : null,
      deltaUnit: 'pct',
      tone: current && throughput < dropLimit ? 'warning' : 'neutral',
      trend: slices.map((slice) => slice.throughput),
      footnote: `基线 ${Math.round(expectedRate)}`,
    },
    {
      id: 'errorRate',
      label: '错误率',
      hint: `错误事件 ÷ 总事件。预警阈值 ${formatPercent(thresholds.errorRateWarn)}，严重阈值 ${formatPercent(thresholds.errorRateCrit)}。`,
      value: errorRate,
      display: (errorRate * 100).toFixed(2),
      unit: '%',
      delta: previous ? (errorRate - previous.errorRate) * 100 : null,
      deltaUnit: 'pp',
      tone: errorRate >= thresholds.errorRateCrit ? 'danger' : errorRate >= thresholds.errorRateWarn ? 'warning' : 'neutral',
      trend: slices.map((slice) => slice.errorRate),
      footnote: `阈值 ${formatPercent(thresholds.errorRateWarn)}`,
    },
    {
      id: 'p95',
      label: 'P95 延迟',
      hint: `95 分位端到端延迟。预警阈值 ${thresholds.p95WarnMs} ms，严重阈值 ${thresholds.p95CritMs} ms。筛选后为加权估算值。`,
      value: p95,
      display: Math.round(p95).toString(),
      unit: 'ms',
      delta: previous && previous.latency.p95 > 0 ? (p95 - previous.latency.p95) / previous.latency.p95 : null,
      deltaUnit: 'pct',
      tone: p95 >= thresholds.p95CritMs ? 'danger' : p95 >= thresholds.p95WarnMs ? 'warning' : 'neutral',
      trend: slices.map((slice) => slice.latency.p95),
      footnote: `阈值 ${thresholds.p95WarnMs} ms`,
    },
    {
      id: 'alerts',
      label: '近 60 秒告警',
      hint: '最近 60 秒内触发的预警与严重告警数量（全局告警始终计入，服务告警随筛选变化）。',
      value: alertCounts.total,
      display: String(alertCounts.total),
      unit: '条',
      delta: null,
      deltaUnit: 'pct',
      tone: alertCounts.critical > 0 ? 'danger' : alertCounts.total > 0 ? 'warning' : 'neutral',
      trend: alertTrend,
      footnote: alertCounts.critical > 0 ? `${alertCounts.critical} 条严重` : alertCounts.warning > 0 ? `${alertCounts.warning} 条预警` : '当前平稳',
    },
  ];
}

export interface ServiceTrendSeries {
  id: string;
  name: string;
  code: string;
  paletteIndex: number;
  values: number[];
}

export interface ServiceTrendModel {
  metric: ChartMetric;
  times: number[];
  series: ServiceTrendSeries[];
}

/** Per-service trend over the trailing window, filtered by the region selection. */
export function buildServiceTrend(
  frames: readonly Frame[],
  cursorIndex: number,
  selection: Selection,
  metric: ChartMetric,
  services: readonly ServiceDef[],
  windowSize = TREND_WINDOW,
): ServiceTrendModel {
  const times: number[] = [];
  const series: ServiceTrendSeries[] = services.map((service) => ({
    id: service.id,
    name: service.name,
    code: service.code,
    paletteIndex: service.paletteIndex,
    values: [],
  }));

  if (frames.length === 0 || cursorIndex < 0) return { metric, times, series };

  const end = Math.min(cursorIndex, frames.length - 1);
  const start = Math.max(0, end - windowSize + 1);
  for (let i = start; i <= end; i += 1) {
    const frame = frames[i] as Frame;
    times.push(frame.t);
    for (const entry of series) {
      // The service dimension is the breakdown axis, so only the region filter applies here.
      const slice = sliceFrame(frame, { service: entry.id, region: selection.region });
      const raw = metric === 'throughput' ? slice.throughput : metric === 'errorRate' ? slice.errorRate : slice.latency.p95;
      entry.values.push(metric === 'errorRate' ? Math.round(raw * 10000) / 10000 : Math.round(raw * 10) / 10);
    }
  }
  return { metric, times, series };
}

export type HealthLevel = 'ok' | 'warn' | 'crit';

export interface RegionBar {
  id: string;
  name: string;
  short: string;
  count: number;
  p95: number;
  avgLatency: number;
  errorRate: number;
  throughput: number;
  selected: boolean;
  dimmed: boolean;
  level: HealthLevel;
}

/** Region latency bars, filtered by the service selection, region selection highlighted. */
export function buildRegionBars(
  frame: Frame | null,
  selection: Selection,
  thresholds: Thresholds,
  regions: readonly RegionDef[],
): RegionBar[] {
  return regions.map((region) => {
    const slice = frame ? sliceFrame(frame, { service: selection.service, region: region.id }) : null;
    const p95 = slice ? slice.latency.p95 : 0;
    const level: HealthLevel = p95 >= thresholds.p95CritMs ? 'crit' : p95 >= thresholds.p95WarnMs ? 'warn' : 'ok';
    const selected = selection.region === region.id;
    return {
      id: region.id,
      name: region.name,
      short: region.short,
      count: slice ? slice.count : 0,
      p95,
      avgLatency: slice ? slice.latency.avg : 0,
      errorRate: slice ? slice.errorRate : 0,
      throughput: slice ? slice.throughput : 0,
      selected,
      dimmed: selection.region !== null && !selected,
      level,
    };
  });
}

export interface ServiceBar {
  id: string;
  name: string;
  code: string;
  paletteIndex: number;
  count: number;
  ok: number;
  degraded: number;
  error: number;
  okShare: number;
  degradedShare: number;
  errorShare: number;
  errorRate: number;
  p95: number;
  selected: boolean;
  dimmed: boolean;
  level: HealthLevel;
}

/** Service health rows, filtered by the region selection, service selection highlighted. */
export function buildServiceBars(
  frame: Frame | null,
  selection: Selection,
  thresholds: Thresholds,
  services: readonly ServiceDef[],
): ServiceBar[] {
  return services.map((service) => {
    const slice = frame ? sliceFrame(frame, { service: service.id, region: selection.region }) : null;
    const count = slice ? slice.count : 0;
    const ok = slice ? slice.ok : 0;
    const degraded = slice ? slice.degraded : 0;
    const error = slice ? slice.error : 0;
    const errorRate = count > 0 ? error / count : 0;
    const selected = selection.service === service.id;
    const level: HealthLevel =
      errorRate >= thresholds.serviceErrorRateCrit
        ? 'crit'
        : errorRate >= thresholds.serviceErrorRateWarn
          ? 'warn'
          : 'ok';
    return {
      id: service.id,
      name: service.name,
      code: service.code,
      paletteIndex: service.paletteIndex,
      count,
      ok,
      degraded,
      error,
      okShare: count > 0 ? ok / count : 0,
      degradedShare: count > 0 ? degraded / count : 0,
      errorShare: count > 0 ? error / count : 0,
      errorRate,
      p95: slice ? slice.latency.p95 : 0,
      selected,
      dimmed: selection.service !== null && !selected,
      level,
    };
  });
}

/** Newest-first table rows matching the selection and at or before the cursor. */
export function selectTableEvents(
  events: readonly StreamEvent[],
  selection: Selection,
  cursorTs: number | null,
  limit = TABLE_LIMIT,
): StreamEvent[] {
  const out: StreamEvent[] = [];
  for (let i = events.length - 1; i >= 0 && out.length < limit; i -= 1) {
    const event = events[i] as StreamEvent;
    if (cursorTs !== null && event.ts > cursorTs) continue;
    if (!eventMatches(event, selection)) continue;
    out.push(event);
  }
  return out;
}

/** Visible alerts: newest first, respecting selection and replay cursor. */
export function selectVisibleAlerts(
  alerts: readonly Alert[],
  selection: Selection,
  cursorTs: number | null,
  limit = FEED_LIMIT,
): Alert[] {
  const out: Alert[] = [];
  for (let i = alerts.length - 1; i >= 0 && out.length < limit; i -= 1) {
    const alert = alerts[i] as Alert;
    if (cursorTs !== null && alert.ts > cursorTs) continue;
    if (!alertMatches(alert, selection)) continue;
    out.push(alert);
  }
  return out;
}

/** Events on the same service within ±3 s of a focus event, closest first. */
export function selectRelatedEvents(
  events: readonly StreamEvent[],
  focus: StreamEvent,
  limit = 8,
): StreamEvent[] {
  const related: StreamEvent[] = [];
  for (const event of events) {
    if (event.id === focus.id) continue;
    if (event.service !== focus.service) continue;
    if (Math.abs(event.ts - focus.ts) > 3000) continue;
    related.push(event);
  }
  related.sort((a, b) => {
    const diff = Math.abs(a.ts - focus.ts) - Math.abs(b.ts - focus.ts);
    return diff !== 0 ? diff : b.ts - a.ts;
  });
  return related.slice(0, limit);
}

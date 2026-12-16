import { describe, expect, it } from 'vitest';
import { REGIONS, THRESHOLDS } from './catalog';
import { emptySelection } from './linkage';
import {
  ALERT_WINDOW_MS,
  KPI_WINDOW,
  buildKpiModel,
  buildRegionBars,
  buildServiceBars,
  buildServiceTrend,
  countActiveAlerts,
  selectRelatedEvents,
  selectTableEvents,
  selectVisibleAlerts,
} from './selectors';
import {
  TEST_SERVICES,
  buildCellsFrame,
  makeAlert,
  makeEvent,
  makeFrame,
  makeLatency,
} from '@/test/factories';

const CELLS = {
  'gateway|east': { count: 20, error: 1, ok: 19, degraded: 0, avgLatency: 40, p95: 80 },
  'gateway|eu': { count: 10, error: 0, ok: 10, degraded: 0, avgLatency: 100, p95: 200 },
  'ledger|east': { count: 10, error: 2, ok: 8, degraded: 0, avgLatency: 60, p95: 120 },
};
const frame = buildCellsFrame(1, CELLS);

describe('buildKpiModel', () => {
  const calmFrame = (seq: number) => {
    const ts = 1_000_000 + seq * 500;
    return makeFrame({
      seq,
      from: ts - 500,
      t: ts,
      count: 80,
      ok: 79,
      degraded: 1,
      error: 0,
      errorRate: 0,
      throughput: 160,
      latency: makeLatency({ p95: 90 }),
    });
  };

  it('fills defaults when there are no frames', () => {
    const kpis = buildKpiModel({
      frames: [],
      cursorIndex: -1,
      selection: emptySelection,
      thresholds: THRESHOLDS,
      expectedRate: 160,
      alerts: [],
    });
    expect(kpis.map((kpi) => kpi.id)).toEqual(['throughput', 'errorRate', 'p95', 'alerts']);
    expect(kpis[0]).toMatchObject({ display: '0', tone: 'neutral', delta: null });
    expect(kpis[0]?.trend).toEqual([]);
  });

  it('computes values, deltas, window length and tones', () => {
    const frames = Array.from({ length: 20 }, (_, index) => calmFrame(index));
    const last = frames[19]!;
    const troubled = makeFrame({
      seq: 19,
      from: last.from,
      t: last.t,
      count: 80,
      ok: 66,
      degraded: 2,
      error: 12,
      errorRate: 0.15,
      throughput: 160,
      latency: makeLatency({ p95: 640 }),
    });
    frames[19] = troubled;

    const kpis = buildKpiModel({
      frames,
      cursorIndex: 19,
      selection: emptySelection,
      thresholds: THRESHOLDS,
      expectedRate: 160,
      alerts: [],
    });

    const [throughput, errorRate, p95, alerts] = kpis;
    expect(throughput?.display).toBe('160');
    expect(throughput?.unit).toBe('事件/秒');
    expect(throughput?.tone).toBe('neutral');
    expect(throughput?.delta).toBeCloseTo(0, 5);
    expect(throughput?.trend).toHaveLength(Math.min(KPI_WINDOW, frames.length));

    expect(errorRate?.display).toBe('15.00');
    expect(errorRate?.unit).toBe('%');
    expect(errorRate?.tone).toBe('danger');
    expect(errorRate?.deltaUnit).toBe('pp');
    expect(errorRate?.delta).toBeCloseTo(15, 5);

    expect(p95?.display).toBe('640');
    expect(p95?.tone).toBe('danger');
    expect(p95?.deltaUnit).toBe('pct');

    expect(alerts?.display).toBe('0');
    expect(alerts?.tone).toBe('neutral');
    expect(alerts?.trend).toHaveLength(Math.min(KPI_WINDOW, frames.length));
  });

  it('flags warning tones from thresholds and alert counts within the trailing minute', () => {
    const frames = Array.from({ length: 12 }, (_, index) => {
      const ts = 1_000_000 + index * 500;
      return makeFrame({
        seq: index,
        from: ts - 500,
        t: ts,
        count: 80,
        error: 5,
        errorRate: 0.0625,
        throughput: 80,
        latency: makeLatency({ p95: 330 }),
      });
    });
    const cursorTs = frames[11]!.t;
    const alerts = [
      makeAlert({ id: 'recent-warning', ts: cursorTs - 5_000, frameSeq: 10, severity: 'warning' }),
      makeAlert({ id: 'recent-critical', ts: cursorTs - 8_000, frameSeq: 10, severity: 'critical', service: 'gateway' }),
      makeAlert({ id: 'too-old', ts: cursorTs - ALERT_WINDOW_MS - 1_000, frameSeq: 1, severity: 'critical' }),
      makeAlert({ id: 'info-only', ts: cursorTs - 2_000, frameSeq: 11, severity: 'info', rule: 'recovery' }),
    ];

    const kpis = buildKpiModel({
      frames,
      cursorIndex: 11,
      selection: emptySelection,
      thresholds: THRESHOLDS,
      expectedRate: 160,
      alerts,
    });
    expect(kpis[0]?.tone).toBe('warning');
    expect(kpis[1]?.tone).toBe('warning');
    expect(kpis[2]?.tone).toBe('warning');
    expect(kpis[3]).toMatchObject({ display: '2', tone: 'danger' });
    expect(kpis[3]?.footnote).toContain('1 条严重');

    const counts = countActiveAlerts(alerts, emptySelection, cursorTs);
    expect(counts).toEqual({ total: 2, critical: 1, warning: 1 });

    // A service filter hides the other service's alert but keeps global ones.
    const filtered = countActiveAlerts(alerts, { service: 'ledger', region: null }, cursorTs);
    expect(filtered).toEqual({ total: 1, critical: 0, warning: 1 });
  });
});

describe('buildServiceTrend', () => {
  const frames = [0, 1, 2, 3].map((seq) => buildCellsFrame(seq, CELLS));

  it('computes per-service series filtered only by the region dimension', () => {
    const trend = buildServiceTrend(frames, 3, { service: 'gateway', region: null }, 'throughput', TEST_SERVICES);
    expect(trend.times).toHaveLength(4);
    expect(trend.series.map((s) => s.id)).toEqual(['gateway', 'ledger']);
    // Service filter must not remove the other series from the breakdown chart.
    expect(trend.series[0]?.values).toEqual([60, 60, 60, 60]); // 30 events / 0.5 s
    expect(trend.series[1]?.values).toEqual([20, 20, 20, 20]);
  });

  it('applies the region filter and switches metrics', () => {
    const euThroughput = buildServiceTrend(frames, 3, { service: null, region: 'eu' }, 'throughput', TEST_SERVICES);
    expect(euThroughput.series[0]?.values).toEqual([20, 20, 20, 20]);
    expect(euThroughput.series[1]?.values).toEqual([0, 0, 0, 0]);

    const errorTrend = buildServiceTrend(frames, 2, emptySelection, 'errorRate', TEST_SERVICES);
    expect(errorTrend.times).toHaveLength(3);
    expect(errorTrend.series[0]?.values[0]).toBeCloseTo(1 / 30, 4);
    expect(errorTrend.series[1]?.values[0]).toBeCloseTo(0.2, 4);

    const p95Trend = buildServiceTrend(frames, 3, emptySelection, 'p95', TEST_SERVICES);
    expect(p95Trend.series[0]?.values[0]).toBe(120); // weighted (80*20 + 200*10) / 30
    expect(p95Trend.series[1]?.values[0]).toBe(120);
  });

  it('respects cursor position and window size, and handles empty input', () => {
    const trend = buildServiceTrend(frames, 1, emptySelection, 'throughput', TEST_SERVICES, 2);
    expect(trend.times).toHaveLength(2);
    expect(trend.times).toEqual([frames[0]!.t, frames[1]!.t]);
    const empty = buildServiceTrend([], -1, emptySelection, 'throughput', TEST_SERVICES);
    expect(empty.times).toEqual([]);
    expect(empty.series[0]?.values).toEqual([]);
  });
});

describe('buildRegionBars', () => {
  it('slices by service, flags levels and dims non-selected regions', () => {
    const bars = buildRegionBars(frame, { service: 'gateway', region: 'east' }, THRESHOLDS, REGIONS);
    expect(bars).toHaveLength(REGIONS.length);
    const east = bars.find((bar) => bar.id === 'east');
    const eu = bars.find((bar) => bar.id === 'eu');
    const north = bars.find((bar) => bar.id === 'north');

    expect(east).toMatchObject({ count: 20, p95: 80, selected: true, dimmed: false, level: 'ok' });
    expect(eu).toMatchObject({ count: 10, p95: 200, selected: false, dimmed: true, level: 'ok' });
    expect(north).toMatchObject({ count: 0, p95: 0, dimmed: true, level: 'ok' });
  });

  it('marks warning and critical levels from thresholds', () => {
    const warn = buildRegionBars(
      frame,
      emptySelection,
      { ...THRESHOLDS, p95WarnMs: 70, p95CritMs: 150 },
      REGIONS,
    );
    expect(warn.find((bar) => bar.id === 'east')?.level).toBe('warn'); // p95 = 93.3
    expect(warn.find((bar) => bar.id === 'eu')?.level).toBe('crit'); // p95 = 200

    const empty = buildRegionBars(null, emptySelection, THRESHOLDS, REGIONS);
    expect(empty.every((bar) => bar.count === 0 && bar.level === 'ok' && !bar.dimmed)).toBe(true);
  });
});

describe('buildServiceBars', () => {
  it('returns service shares filtered by the region selection', () => {
    const bars = buildServiceBars(frame, { service: null, region: 'east' }, THRESHOLDS, TEST_SERVICES);
    expect(bars.map((bar) => bar.id)).toEqual(['gateway', 'ledger']);
    const gateway = bars[0]!;
    const ledger = bars[1]!;
    expect(gateway).toMatchObject({ count: 20, ok: 19, error: 1, dimmed: false, level: 'ok' });
    expect(gateway.okShare + gateway.degradedShare + gateway.errorShare).toBeCloseTo(1, 5);
    expect(ledger.count).toBe(10);
    expect(ledger.errorRate).toBeCloseTo(0.2, 4);
    expect(ledger.level).toBe('warn');
  });

  it('dims other services when a service is selected and handles null frames', () => {
    const bars = buildServiceBars(frame, { service: 'ledger', region: null }, THRESHOLDS, TEST_SERVICES);
    expect(bars[0]).toMatchObject({ id: 'gateway', selected: false, dimmed: true });
    expect(bars[1]).toMatchObject({ id: 'ledger', selected: true, dimmed: false });
    const empty = buildServiceBars(null, emptySelection, THRESHOLDS, TEST_SERVICES);
    expect(empty.every((bar) => bar.count === 0 && bar.okShare === 0)).toBe(true);
  });
});

describe('table / feed / related selectors', () => {
  const events = [
    makeEvent({ id: 1, ts: 1000, service: 'gateway', region: 'east' }),
    makeEvent({ id: 2, ts: 2000, service: 'ledger', region: 'eu' }),
    makeEvent({ id: 3, ts: 3000, service: 'gateway', region: 'eu' }),
    makeEvent({ id: 4, ts: 4000, service: 'ledger', region: 'east' }),
    makeEvent({ id: 5, ts: 5000, service: 'gateway', region: 'east' }),
  ];

  it('returns newest-first events honouring selection, cursor and limit', () => {
    expect(selectTableEvents(events, emptySelection, null).map((e) => e.id)).toEqual([5, 4, 3, 2, 1]);
    expect(selectTableEvents(events, emptySelection, 3500).map((e) => e.id)).toEqual([3, 2, 1]);
    expect(selectTableEvents(events, { service: 'gateway', region: 'east' }, null).map((e) => e.id)).toEqual([5, 1]);
    expect(selectTableEvents(events, emptySelection, null, 2).map((e) => e.id)).toEqual([5, 4]);
  });

  it('returns visible alerts newest-first with selection and cursor', () => {
    const alerts = [
      makeAlert({ id: 'w', ts: 1000, severity: 'warning', service: null }),
      makeAlert({ id: 's', ts: 2000, severity: 'critical', service: 'gateway' }),
      makeAlert({ id: 'r', ts: 3000, severity: 'info', service: 'gateway', rule: 'recovery' }),
    ];
    expect(selectVisibleAlerts(alerts, emptySelection, null).map((a) => a.id)).toEqual(['r', 's', 'w']);
    expect(selectVisibleAlerts(alerts, { service: 'ledger', region: null }, null).map((a) => a.id)).toEqual(['w']);
    expect(selectVisibleAlerts(alerts, emptySelection, 1500).map((a) => a.id)).toEqual(['w']);
  });

  it('finds related events on the same service within three seconds, closest first', () => {
    const focus = makeEvent({ id: 100, ts: 10_000, service: 'gateway' });
    const pool = [
      focus,
      makeEvent({ id: 101, ts: 10_500, service: 'gateway' }),
      makeEvent({ id: 102, ts: 8_200, service: 'gateway' }),
      makeEvent({ id: 103, ts: 10_100, service: 'ledger' }),
      makeEvent({ id: 104, ts: 16_000, service: 'gateway' }),
    ];
    expect(selectRelatedEvents(pool, focus).map((e) => e.id)).toEqual([101, 102]);
    expect(selectRelatedEvents(pool, focus, 1).map((e) => e.id)).toEqual([101]);
  });
});

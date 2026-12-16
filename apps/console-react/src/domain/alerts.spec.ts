import { describe, expect, it } from 'vitest';
import { deriveAlerts, type AlertContext } from './alerts';
import { SERVICES, THRESHOLDS } from './catalog';
import type { Frame } from './types';
import { makeFrame, makeGroup } from '@/test/factories';

const ctx: AlertContext = {
  thresholds: THRESHOLDS,
  expectedRate: 160,
  services: SERVICES,
};

function frameWith(seq: number, overrides: Partial<Omit<Frame, 'seq'>> = {}) {
  return makeFrame({ seq, ...overrides });
}

describe('deriveAlerts — global error rate', () => {
  it('stays quiet on healthy frames', () => {
    const calm = frameWith(1, { count: 80, error: 1, errorRate: 0.0125, throughput: 160 });
    expect(deriveAlerts(calm, null, ctx)).toEqual([]);
  });

  it('fires once on the rising edge, not on every breached bucket', () => {
    const calm = frameWith(1, { count: 80, error: 1, errorRate: 0.0125 });
    const warn = frameWith(2, { count: 80, error: 6, errorRate: 0.075 });
    const warnAgain = frameWith(3, { count: 80, error: 8, errorRate: 0.1 });

    const first = deriveAlerts(warn, calm, ctx);
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({
      severity: 'warning',
      rule: 'error-rate',
      frameSeq: 2,
      service: null,
      id: 'error-rate:global:2',
    });
    expect(deriveAlerts(warnAgain, warn, ctx).filter((a) => a.rule === 'error-rate')).toEqual([]);
  });

  it('escalates to a single critical alert when jumping straight above the critical threshold', () => {
    const calm = frameWith(1, { count: 80, error: 0, errorRate: 0 });
    const critical = frameWith(2, { count: 80, error: 14, errorRate: 0.175 });
    const alerts = deriveAlerts(critical, calm, ctx).filter((a) => a.rule === 'error-rate');
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ severity: 'critical', rule: 'error-rate' });
    expect(alerts[0]?.title).toContain('17.5%');
  });

  it('emits an info recovery alert when the rate drops below the warning threshold', () => {
    const high = frameWith(1, { count: 80, error: 8, errorRate: 0.1 });
    const calm = frameWith(2, { count: 80, error: 1, errorRate: 0.0125 });
    const alerts = deriveAlerts(calm, high, ctx);
    const recovery = alerts.find((alert) => alert.rule === 'recovery');
    expect(recovery).toMatchObject({ severity: 'info', frameSeq: 2, service: null });
    expect(recovery?.title).toContain('回落');
  });
});

describe('deriveAlerts — latency', () => {
  it('fires warning and critical latency alerts on the rising edge', () => {
    const calm = frameWith(1, { latency: { avg: 50, p50: 45, p95: 90, p99: 140 } });
    const warn = frameWith(2, { latency: { avg: 100, p50: 90, p95: 360, p99: 500 } });
    const crit = frameWith(3, { latency: { avg: 200, p50: 180, p95: 640, p99: 900 } });

    const warnAlerts = deriveAlerts(warn, calm, ctx).filter((a) => a.rule === 'latency');
    expect(warnAlerts).toHaveLength(1);
    expect(warnAlerts[0]).toMatchObject({ severity: 'warning', unit: 'ms' });

    const critAlerts = deriveAlerts(crit, warn, ctx).filter((a) => a.rule === 'latency');
    expect(critAlerts).toHaveLength(1);
    expect(critAlerts[0]?.severity).toBe('critical');

    const recovered = frameWith(4, { latency: { avg: 50, p50: 45, p95: 120, p99: 160 } });
    const recovery = deriveAlerts(recovered, crit, ctx).find((a) => a.rule === 'recovery');
    expect(recovery).toMatchObject({ severity: 'info', unit: 'ms' });
  });
});

describe('deriveAlerts — per-service bursts', () => {
  it('ignores services below the minimum bucket count', () => {
    const frame = frameWith(1, {
      services: { gateway: makeGroup({ count: 4, error: 3, errorRate: 0.75 }) },
    });
    expect(deriveAlerts(frame, frameWith(0, {}), ctx).filter((a) => a.rule === 'error-burst')).toEqual([]);
  });

  it('fires warning then critical per service with a service-scoped id', () => {
    const calm = frameWith(1, {
      services: { ledger: makeGroup({ count: 30, error: 0, errorRate: 0 }) },
    });
    const burst = frameWith(2, {
      services: { ledger: makeGroup({ count: 30, error: 7, errorRate: 0.2333 }) },
    });
    const warn = deriveAlerts(burst, calm, ctx).filter((a) => a.rule === 'error-burst');
    expect(warn).toHaveLength(1);
    expect(warn[0]).toMatchObject({
      severity: 'warning',
      service: 'ledger',
      id: 'error-burst:ledger:2',
      rule: 'error-burst',
    });
    expect(warn[0]?.title).toContain('账本引擎');

    const worse = frameWith(3, {
      services: { ledger: makeGroup({ count: 30, error: 12, errorRate: 0.4 }) },
    });
    const crit = deriveAlerts(worse, burst, ctx).filter((a) => a.rule === 'error-burst');
    expect(crit).toHaveLength(1);
    expect(crit[0]?.severity).toBe('critical');

    const healed = frameWith(4, {
      services: { ledger: makeGroup({ count: 30, error: 1, errorRate: 0.0333 }) },
    });
    const recovery = deriveAlerts(healed, worse, ctx).find((a) => a.rule === 'recovery');
    expect(recovery).toMatchObject({ service: 'ledger', severity: 'info' });
  });
});

describe('deriveAlerts — throughput drop', () => {
  it('fires when throughput falls under the configured share of baseline', () => {
    const calm = frameWith(1, { throughput: 160 });
    const drop = frameWith(2, { throughput: 80 });
    const alerts = deriveAlerts(drop, calm, ctx).filter((a) => a.rule === 'throughput-drop');
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ severity: 'warning', unit: 'rate', frameSeq: 2 });

    const recovered = frameWith(3, { throughput: 155 });
    const recovery = deriveAlerts(recovered, drop, ctx).find((a) => a.rule === 'recovery');
    expect(recovery?.title).toContain('吞吐恢复');
  });

  it('does not fire on the very first frame (no previous baseline)', () => {
    const first = frameWith(0, { throughput: 10 });
    expect(deriveAlerts(first, null, ctx).filter((a) => a.rule === 'throughput-drop')).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import {
  aggregateBucket,
  cellKey,
  combineGroups,
  createGroupAgg,
  parseCellKey,
  percentile,
  summarizeLatencies,
} from './aggregate';
import { makeEvent, makeGroup } from '@/test/factories';

describe('percentile / latency summary', () => {
  it('uses nearest-rank percentiles on ascending data', () => {
    const sorted = [10, 20, 30, 40];
    expect(percentile(sorted, 0.5)).toBe(20);
    expect(percentile(sorted, 0.95)).toBe(40);
    expect(percentile(sorted, 1)).toBe(40);
    expect(percentile([], 0.95)).toBe(0);
  });

  it('summarises latency percentiles and rounds to one decimal', () => {
    const values = Array.from({ length: 100 }, (_, index) => index + 1);
    const summary = summarizeLatencies(values);
    expect(summary.p50).toBe(50);
    expect(summary.p95).toBe(95);
    expect(summary.p99).toBe(99);
    expect(summary.avg).toBe(50.5);
    expect(summarizeLatencies([])).toEqual({ avg: 0, p50: 0, p95: 0, p99: 0 });
  });
});

describe('aggregateBucket', () => {
  const events = [
    makeEvent({ id: 1, ts: 1000, service: 'gateway', region: 'east', status: 'ok', latencyMs: 40, bytes: 100 }),
    makeEvent({ id: 2, ts: 1100, service: 'gateway', region: 'east', status: 'degraded', latencyMs: 120, bytes: 200 }),
    makeEvent({ id: 3, ts: 1200, service: 'ledger', region: 'east', status: 'error', latencyMs: 80, bytes: 300 }),
    makeEvent({ id: 4, ts: 1300, service: 'ledger', region: 'eu', status: 'ok', latencyMs: 200, bytes: 400 }),
  ];

  it('aggregates totals, groups and joint cells', () => {
    const frame = aggregateBucket(events, 7, 1000, 1500);
    expect(frame.seq).toBe(7);
    expect(frame.from).toBe(1000);
    expect(frame.t).toBe(1500);
    expect(frame.count).toBe(4);
    expect(frame.ok).toBe(2);
    expect(frame.degraded).toBe(1);
    expect(frame.error).toBe(1);
    expect(frame.errorRate).toBeCloseTo(0.25, 4);
    expect(frame.throughput).toBe(8);
    expect(frame.bytes).toBe(1000);

    expect(frame.services.gateway).toMatchObject({ count: 2, ok: 1, degraded: 1, error: 0 });
    expect(frame.services.gateway?.errorRate).toBe(0);
    expect(frame.services.ledger).toMatchObject({ count: 2, error: 1, errorRate: 0.5 });
    expect(frame.regions.east).toMatchObject({ count: 3, error: 1 });
    expect(frame.regions.eu).toMatchObject({ count: 1, ok: 1 });
    expect(frame.cells[cellKey('gateway', 'east')]).toMatchObject({ count: 2 });
    expect(frame.cells[cellKey('ledger', 'eu')]).toMatchObject({ count: 1 });
    expect(Object.keys(frame.cells)).toHaveLength(3);
  });

  it('handles an empty bucket without dividing by zero', () => {
    const frame = aggregateBucket([], 0, 0, 500);
    expect(frame.count).toBe(0);
    expect(frame.errorRate).toBe(0);
    expect(frame.throughput).toBe(0);
    expect(frame.latency).toEqual({ avg: 0, p50: 0, p95: 0, p99: 0 });
  });

  it('round-trips cell keys', () => {
    expect(parseCellKey(cellKey('gateway', 'east'))).toEqual({ service: 'gateway', region: 'east' });
  });
});

describe('combineGroups', () => {
  it('returns an empty group when nothing matched', () => {
    expect(combineGroups([])).toMatchObject({ count: 0, errorRate: 0, p95: 0 });
    expect(combineGroups([makeGroup({ count: 0 })]).count).toBe(0);
  });

  it('sums counts exactly and weights latency by count', () => {
    const a = makeGroup({ count: 10, error: 1, ok: 9, avgLatency: 40, p95: 80 });
    const b = makeGroup({ count: 30, error: 0, ok: 30, avgLatency: 80, p95: 160 });
    const merged = combineGroups([a, b]);
    expect(merged.count).toBe(40);
    expect(merged.error).toBe(1);
    expect(merged.errorRate).toBeCloseTo(0.025, 4);
    expect(merged.avgLatency).toBe(70);
    expect(merged.p95).toBe(140);
  });

  it('createGroupAgg matches combineGroups for a single bucket', () => {
    const events = [makeEvent({ id: 1, latencyMs: 50 }), makeEvent({ id: 2, latencyMs: 150, status: 'error' })];
    const direct = createGroupAgg(events);
    expect(direct.count).toBe(2);
    expect(direct.errorRate).toBe(0.5);
    expect(direct.avgLatency).toBe(100);
  });
});

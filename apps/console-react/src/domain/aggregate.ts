import type { Frame, GroupAgg, LatencySummary, StreamEvent } from './types';

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function cellKey(service: string, region: string): string {
  return `${service}|${region}`;
}

export function parseCellKey(key: string): { service: string; region: string } {
  const sep = key.indexOf('|');
  return {
    service: key.slice(0, sep),
    region: key.slice(sep + 1),
  };
}

/** Nearest-rank percentile over an ascending-sorted array. */
export function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const rank = Math.ceil(p * sorted.length);
  const index = Math.min(sorted.length - 1, Math.max(0, rank - 1));
  return sorted[index] ?? 0;
}

export function summarizeLatencies(values: readonly number[]): LatencySummary {
  if (values.length === 0) return { avg: 0, p50: 0, p95: 0, p99: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  let sum = 0;
  for (const value of sorted) sum += value;
  return {
    avg: round1(sum / sorted.length),
    p50: round1(percentile(sorted, 0.5)),
    p95: round1(percentile(sorted, 0.95)),
    p99: round1(percentile(sorted, 0.99)),
  };
}

export const EMPTY_GROUP: GroupAgg = {
  count: 0,
  ok: 0,
  degraded: 0,
  error: 0,
  errorRate: 0,
  avgLatency: 0,
  p95: 0,
};

export function createGroupAgg(events: readonly StreamEvent[]): GroupAgg {
  if (events.length === 0) return { ...EMPTY_GROUP };
  let ok = 0;
  let degraded = 0;
  let error = 0;
  let latencySum = 0;
  const latencies: number[] = [];
  for (const event of events) {
    if (event.status === 'ok') ok += 1;
    else if (event.status === 'degraded') degraded += 1;
    else error += 1;
    latencySum += event.latencyMs;
    latencies.push(event.latencyMs);
  }
  latencies.sort((a, b) => a - b);
  const count = events.length;
  return {
    count,
    ok,
    degraded,
    error,
    errorRate: round4(error / count),
    avgLatency: round1(latencySum / count),
    p95: round1(percentile(latencies, 0.95)),
  };
}

/**
 * Combine disjoint groups into one. Counts and error rates are exact; latency
 * figures are count-weighted means of the group summaries (an estimate, since
 * raw samples are not retained in frames). With a single input group the
 * result equals that group's values.
 */
export function combineGroups(groups: readonly GroupAgg[]): GroupAgg {
  let count = 0;
  let ok = 0;
  let degraded = 0;
  let error = 0;
  let avgWeighted = 0;
  let p95Weighted = 0;
  for (const group of groups) {
    if (group.count <= 0) continue;
    count += group.count;
    ok += group.ok;
    degraded += group.degraded;
    error += group.error;
    avgWeighted += group.avgLatency * group.count;
    p95Weighted += group.p95 * group.count;
  }
  if (count === 0) return { ...EMPTY_GROUP };
  return {
    count,
    ok,
    degraded,
    error,
    errorRate: round4(error / count),
    avgLatency: round1(avgWeighted / count),
    p95: round1(p95Weighted / count),
  };
}

/** Aggregate a bucket of events into a frame. Pure: same events in, same frame out. */
export function aggregateBucket(
  events: readonly StreamEvent[],
  seq: number,
  from: number,
  to: number,
): Frame {
  const durationSec = Math.max(0.001, (to - from) / 1000);
  let ok = 0;
  let degraded = 0;
  let error = 0;
  let bytes = 0;
  const latencies: number[] = [];

  const byService = new Map<string, StreamEvent[]>();
  const byRegion = new Map<string, StreamEvent[]>();
  const byCell = new Map<string, StreamEvent[]>();

  for (const event of events) {
    if (event.status === 'ok') ok += 1;
    else if (event.status === 'degraded') degraded += 1;
    else error += 1;
    bytes += event.bytes;
    latencies.push(event.latencyMs);

    let serviceBucket = byService.get(event.service);
    if (!serviceBucket) {
      serviceBucket = [];
      byService.set(event.service, serviceBucket);
    }
    serviceBucket.push(event);

    let regionBucket = byRegion.get(event.region);
    if (!regionBucket) {
      regionBucket = [];
      byRegion.set(event.region, regionBucket);
    }
    regionBucket.push(event);

    const key = cellKey(event.service, event.region);
    let cellBucket = byCell.get(key);
    if (!cellBucket) {
      cellBucket = [];
      byCell.set(key, cellBucket);
    }
    cellBucket.push(event);
  }

  const services: Record<string, GroupAgg> = {};
  for (const [id, bucket] of byService) services[id] = createGroupAgg(bucket);
  const regions: Record<string, GroupAgg> = {};
  for (const [id, bucket] of byRegion) regions[id] = createGroupAgg(bucket);
  const cells: Record<string, GroupAgg> = {};
  for (const [key, bucket] of byCell) cells[key] = createGroupAgg(bucket);

  const count = events.length;
  return {
    seq,
    from,
    t: to,
    count,
    ok,
    degraded,
    error,
    errorRate: count === 0 ? 0 : round4(error / count),
    throughput: round1(count / durationSec),
    bytes,
    latency: summarizeLatencies(latencies),
    services,
    regions,
    cells,
  };
}

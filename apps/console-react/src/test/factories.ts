import { EMPTY_GROUP, cellKey, round4 } from '@/domain/aggregate';
import type {
  Alert,
  Frame,
  GroupAgg,
  LatencySummary,
  ServiceDef,
  StreamEvent,
} from '@/domain/types';

export function makeEvent(overrides: Partial<StreamEvent> & { id: number }): StreamEvent {
  return {
    ts: 1_000_000 + overrides.id * 10,
    frameSeq: 1,
    service: 'gateway',
    region: 'east',
    endpoint: '/v1/query',
    status: 'ok',
    latencyMs: 40,
    bytes: 1024,
    traceId: `trace-${overrides.id}`,
    ...overrides,
  };
}

export function makeGroup(overrides: Partial<GroupAgg> = {}): GroupAgg {
  const count = overrides.count ?? 10;
  const error = overrides.error ?? 0;
  return {
    ...EMPTY_GROUP,
    count,
    ok: count - error,
    errorRate: round4(error / Math.max(1, count)),
    avgLatency: 50,
    p95: 90,
    ...overrides,
  };
}

export function makeLatency(overrides: Partial<LatencySummary> = {}): LatencySummary {
  return { avg: 50, p50: 45, p95: 90, p99: 140, ...overrides };
}

export interface FrameOverrides extends Partial<Omit<Frame, 'seq'>> {
  seq: number;
}

export function makeFrame(overrides: FrameOverrides): Frame {
  const { seq, ...rest } = overrides;
  const from = rest.from ?? 1_000_000 + seq * 500;
  const t = rest.t ?? from + 500;
  const count = rest.count ?? 80;
  const error = rest.error ?? 0;
  return {
    seq,
    from,
    t,
    count,
    ok: count - error,
    degraded: 2,
    error,
    errorRate: round4(error / Math.max(1, count)),
    throughput: 160,
    bytes: 10_000,
    latency: makeLatency(),
    services: {},
    regions: {},
    cells: {},
    ...rest,
  };
}

export function makeAlert(overrides: Partial<Alert> & { id: string }): Alert {
  return {
    ts: 1_000_500,
    frameSeq: 1,
    severity: 'warning',
    rule: 'error-rate',
    title: '测试告警',
    detail: '测试详情',
    service: null,
    region: null,
    value: 0.06,
    unit: 'ratio',
    ...overrides,
  };
}

/** Deterministic small services/regions set for selector tests. */
export const TEST_SERVICES: ServiceDef[] = [
  {
    id: 'gateway',
    name: 'API 网关',
    code: 'GW',
    paletteIndex: 1,
    weight: 60,
    baseLatencyMs: 38,
    endpoints: ['/v1/query'],
  },
  {
    id: 'ledger',
    name: '账本引擎',
    code: 'LG',
    paletteIndex: 3,
    weight: 40,
    baseLatencyMs: 62,
    endpoints: ['/ledger/commit'],
  },
];

export function buildCellsFrame(
  seq: number,
  cells: Record<string, Partial<GroupAgg>>,
  ts = 1_000_000 + seq * 500,
): Frame {
  const built: Record<string, GroupAgg> = {};
  let count = 0;
  let error = 0;
  let ok = 0;
  let degraded = 0;
  const services: Record<string, GroupAgg> = {};
  const regions: Record<string, GroupAgg> = {};

  for (const [key, partial] of Object.entries(cells)) {
    const group = makeGroup(partial);
    built[cellKey(key.split('|')[0] as string, key.split('|')[1] as string)] = group;
    count += group.count;
    error += group.error;
    ok += group.ok;
    degraded += group.degraded;
  }

  for (const key of Object.keys(built)) {
    const [service, region] = key.split('|') as [string, string];
    for (const [map, id] of [
      [services, service],
      [regions, region],
    ] as const) {
      const existing = map[id];
      if (!existing) {
        map[id] = { ...(built[key] as GroupAgg) };
      } else {
        map[id] = {
          ...existing,
          count: existing.count + (built[key] as GroupAgg).count,
          error: existing.error + (built[key] as GroupAgg).error,
          ok: existing.ok + (built[key] as GroupAgg).ok,
          degraded: existing.degraded + (built[key] as GroupAgg).degraded,
        };
      }
    }
  }

  return makeFrame({
    seq,
    from: ts - 500,
    t: ts,
    count,
    ok,
    degraded,
    error,
    errorRate: count > 0 ? error / count : 0,
    cells: built,
    services,
    regions,
  });
}

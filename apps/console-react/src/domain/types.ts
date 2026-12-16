/**
 * Core domain types for the Pulse console.
 *
 * Everything here is plain data: worker, mock API, pure selectors and UI all
 * speak the same vocabulary. Keep this module free of runtime code so it can be
 * imported from the Web Worker, the main thread and unit tests alike.
 */

export type EventStatus = 'ok' | 'degraded' | 'error';

export type Severity = 'info' | 'warning' | 'critical';

export type AlertRule =
  | 'error-rate'
  | 'latency'
  | 'error-burst'
  | 'throughput-drop'
  | 'recovery';

export interface ServiceDef {
  id: string;
  /** Human readable name, e.g. "API 网关". */
  name: string;
  /** Short uppercase code used in dense chrome, e.g. "GW". */
  code: string;
  /** Index into the token chart palette (`--color-chart-N`), 1-based. */
  paletteIndex: number;
  /** Relative traffic share used by the seeded generator. */
  weight: number;
  /** Baseline service latency in milliseconds. */
  baseLatencyMs: number;
  endpoints: readonly string[];
}

export interface RegionDef {
  id: string;
  /** e.g. "华东 · 上海". */
  name: string;
  /** e.g. "华东". */
  short: string;
  weight: number;
  baseLatencyMs: number;
}

export interface Thresholds {
  /** Global error-rate warning threshold (0..1). */
  errorRateWarn: number;
  /** Global error-rate critical threshold (0..1). */
  errorRateCrit: number;
  /** Global p95 latency warning threshold in ms. */
  p95WarnMs: number;
  /** Global p95 latency critical threshold in ms. */
  p95CritMs: number;
  /** Per-service error-rate warning threshold (0..1). */
  serviceErrorRateWarn: number;
  /** Per-service error-rate critical threshold (0..1). */
  serviceErrorRateCrit: number;
  /** Minimum events in a bucket before per-service rules can fire. */
  serviceMinCount: number;
  /** Relative throughput drop from baseline that triggers a warning (0..1). */
  throughputDropRatio: number;
}

export interface StreamEvent {
  /** Monotonic unique id (`frameSeq * EVENTS_PER_SLOT + index`). */
  id: number;
  /** Event timestamp (epoch ms). */
  ts: number;
  /** Frame (bucket) that produced the event. */
  frameSeq: number;
  service: string;
  region: string;
  endpoint: string;
  status: EventStatus;
  latencyMs: number;
  bytes: number;
  traceId: string;
}

export interface LatencySummary {
  avg: number;
  p50: number;
  p95: number;
  p99: number;
}

export interface GroupAgg {
  count: number;
  ok: number;
  degraded: number;
  error: number;
  errorRate: number;
  avgLatency: number;
  p95: number;
}

export interface Frame {
  /** Monotonic frame (bucket) sequence number. */
  seq: number;
  /** Bucket start timestamp (epoch ms). */
  from: number;
  /** Bucket end timestamp (epoch ms). */
  t: number;
  count: number;
  ok: number;
  degraded: number;
  error: number;
  errorRate: number;
  /** Events per second inside this bucket. */
  throughput: number;
  bytes: number;
  latency: LatencySummary;
  services: Record<string, GroupAgg>;
  regions: Record<string, GroupAgg>;
  /** Joint service × region aggregates, keyed `service|region`. */
  cells: Record<string, GroupAgg>;
}

export interface Alert {
  id: string;
  /** When the alert fired (epoch ms). */
  ts: number;
  /** Frame the alert belongs to; null for seeded historical alerts. */
  frameSeq: number | null;
  severity: Severity;
  rule: AlertRule;
  title: string;
  detail: string;
  service: string | null;
  region: string | null;
  value: number;
  unit: string;
}

/** Alert shipped by the mock API; `agoMs` is resolved against stream start. */
export interface SeedAlert extends Omit<Alert, 'ts' | 'frameSeq'> {
  agoMs: number;
}

export interface StreamConfig {
  seed: number;
  frameMs: number;
  eventsPerSecond: number;
  frameCapacity: number;
  eventCapacity: number;
  alertCapacity: number;
}

export interface BootstrapData {
  config: StreamConfig;
  services: ServiceDef[];
  regions: RegionDef[];
  thresholds: Thresholds;
  seedAlerts: SeedAlert[];
  /** Fixed timestamp so the payload is deterministic across fetches. */
  generatedAt: number;
}

export interface Runbook {
  service: string;
  owner: string;
  oncall: string;
  tier: 'T0' | 'T1' | 'T2';
  sla: string;
  summary: string;
  steps: string[];
  dependencies: string[];
}

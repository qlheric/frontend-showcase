import { combineGroups, parseCellKey, round1 } from './aggregate';
import type { Alert, Frame, GroupAgg, LatencySummary, StreamEvent } from './types';

/**
 * Cross-filter state: the three ECharts views, the KPI strip, the alert feed
 * and the event table are all driven by one selection of `service` and/or
 * `region`. Dimensions combine with AND; a chart that owns a dimension keeps
 * showing all of its categories (dimmed) so the user can switch in one click.
 */

export interface Selection {
  service: string | null;
  region: string | null;
}

export const emptySelection: Selection = { service: null, region: null };

export type LinkageAction =
  | { type: 'toggleService'; id: string }
  | { type: 'toggleRegion'; id: string }
  | { type: 'set'; selection: Partial<Selection> }
  | { type: 'clear' };

export function linkageReducer(state: Selection, action: LinkageAction): Selection {
  switch (action.type) {
    case 'toggleService': {
      const next = state.service === action.id ? null : action.id;
      if (next === state.service) return state;
      return { ...state, service: next };
    }
    case 'toggleRegion': {
      const next = state.region === action.id ? null : action.id;
      if (next === state.region) return state;
      return { ...state, region: next };
    }
    case 'set': {
      const service = action.selection.service === undefined ? state.service : action.selection.service;
      const region = action.selection.region === undefined ? state.region : action.selection.region;
      if (service === state.service && region === state.region) return state;
      return { service, region };
    }
    case 'clear':
      return state.service === null && state.region === null ? state : emptySelection;
    default:
      return state;
  }
}

export function hasSelection(selection: Selection): boolean {
  return selection.service !== null || selection.region !== null;
}

/** Does a single-dimension record match the selection? Null fields are global. */
export function matchesSelection(
  service: string | null,
  region: string | null,
  selection: Selection,
): boolean {
  if (selection.service !== null && service !== selection.service) {
    // A record without a specific service (global) still matches a service filter.
    if (service !== null) return false;
  }
  if (selection.region !== null && region !== selection.region) {
    if (region !== null) return false;
  }
  return true;
}

/** Events are always concrete, so filters are strict here. */
export function eventMatches(event: Pick<StreamEvent, 'service' | 'region'>, selection: Selection): boolean {
  if (selection.service !== null && event.service !== selection.service) return false;
  if (selection.region !== null && event.region !== selection.region) return false;
  return true;
}

export function filterEvents(
  events: readonly StreamEvent[],
  selection: Selection,
): StreamEvent[] {
  if (selection.service === null && selection.region === null) return [...events];
  return events.filter((event) => eventMatches(event, selection));
}

export interface FrameSlice {
  count: number;
  ok: number;
  degraded: number;
  error: number;
  errorRate: number;
  throughput: number;
  bytes: number;
  latency: LatencySummary;
  /** Per-service aggregates over the selected regions. */
  services: Record<string, GroupAgg>;
  /** Per-region aggregates over the selected services. */
  regions: Record<string, GroupAgg>;
  matchedCells: number;
}

export const EMPTY_SLICE: FrameSlice = {
  count: 0,
  ok: 0,
  degraded: 0,
  error: 0,
  errorRate: 0,
  throughput: 0,
  bytes: 0,
  latency: { avg: 0, p50: 0, p95: 0, p99: 0 },
  services: {},
  regions: {},
  matchedCells: 0,
};

/**
 * Slice a frame's joint cells by selection. Counts and error rates are exact;
 * latency percentiles are count-weighted estimates from the cells.
 */
export function sliceFrame(frame: Frame, selection: Selection): FrameSlice {
  if (selection.service === null && selection.region === null) {
    return {
      count: frame.count,
      ok: frame.ok,
      degraded: frame.degraded,
      error: frame.error,
      errorRate: frame.errorRate,
      throughput: frame.throughput,
      bytes: frame.bytes,
      latency: frame.latency,
      services: frame.services,
      regions: frame.regions,
      matchedCells: Object.keys(frame.cells).length,
    };
  }

  const matched: GroupAgg[] = [];
  const byService = new Map<string, GroupAgg[]>();
  const byRegion = new Map<string, GroupAgg[]>();

  for (const [key, agg] of Object.entries(frame.cells)) {
    if (agg.count <= 0) continue;
    const { service, region } = parseCellKey(key);
    if (selection.service !== null && service !== selection.service) continue;
    if (selection.region !== null && region !== selection.region) continue;

    matched.push(agg);
    let serviceList = byService.get(service);
    if (!serviceList) {
      serviceList = [];
      byService.set(service, serviceList);
    }
    serviceList.push(agg);

    let regionList = byRegion.get(region);
    if (!regionList) {
      regionList = [];
      byRegion.set(region, regionList);
    }
    regionList.push(agg);
  }

  if (matched.length === 0) {
    return { ...EMPTY_SLICE, latency: { ...EMPTY_SLICE.latency }, services: {}, regions: {} };
  }

  const total = combineGroups(matched);
  const services: Record<string, GroupAgg> = {};
  for (const [id, groups] of byService) services[id] = combineGroups(groups);
  const regions: Record<string, GroupAgg> = {};
  for (const [id, groups] of byRegion) regions[id] = combineGroups(groups);

  const durationSec = Math.max(0.001, (frame.t - frame.from) / 1000);
  return {
    count: total.count,
    ok: total.ok,
    degraded: total.degraded,
    error: total.error,
    errorRate: total.errorRate,
    throughput: round1(total.count / durationSec),
    bytes: frame.bytes,
    latency: {
      avg: total.avgLatency,
      p50: total.avgLatency,
      p95: total.p95,
      p99: total.p95,
    },
    services,
    regions,
    matchedCells: matched.length,
  };
}

/** Alerts: global alerts (service === null) always survive a service filter. */
export function alertMatches(alert: Alert, selection: Selection): boolean {
  return matchesSelection(alert.service, alert.region, selection);
}

export function sliceAlerts(
  alerts: readonly Alert[],
  selection: Selection,
  cursorTs: number | null,
  limit = 40,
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


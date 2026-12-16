import { describe, expect, it } from 'vitest';
import { cellKey } from './aggregate';
import {
  alertMatches,
  emptySelection,
  eventMatches,
  filterEvents,
  hasSelection,
  linkageReducer,
  matchesSelection,
  sliceAlerts,
  sliceFrame,
} from './linkage';
import { buildCellsFrame, makeAlert, makeEvent } from '@/test/factories';

const CELLS = {
  'gateway|east': { count: 20, error: 1, ok: 19, degraded: 0, avgLatency: 40, p95: 80 },
  'gateway|eu': { count: 10, error: 0, ok: 10, degraded: 0, avgLatency: 100, p95: 200 },
  'ledger|east': { count: 10, error: 2, ok: 8, degraded: 0, avgLatency: 60, p95: 120 },
};

const frame = buildCellsFrame(1, CELLS);

describe('linkageReducer', () => {
  it('toggles service and region independently', () => {
    let state = linkageReducer(emptySelection, { type: 'toggleService', id: 'gateway' });
    expect(state).toEqual({ service: 'gateway', region: null });
    state = linkageReducer(state, { type: 'toggleRegion', id: 'east' });
    expect(state).toEqual({ service: 'gateway', region: 'east' });
    state = linkageReducer(state, { type: 'toggleService', id: 'gateway' });
    expect(state).toEqual({ service: null, region: 'east' });
    expect(hasSelection(state)).toBe(true);
    state = linkageReducer(state, { type: 'toggleRegion', id: 'east' });
    expect(state).toEqual(emptySelection);
    expect(hasSelection(state)).toBe(false);
  });

  it('switches service selection directly and clears everything', () => {
    let state = linkageReducer(emptySelection, { type: 'toggleService', id: 'gateway' });
    state = linkageReducer(state, { type: 'toggleService', id: 'ledger' });
    expect(state.service).toBe('ledger');
    expect(linkageReducer(state, { type: 'clear' })).toEqual(emptySelection);
    expect(linkageReducer(emptySelection, { type: 'clear' })).toBe(emptySelection);
  });

  it('returns the same reference when nothing changes', () => {
    const state = { service: 'gateway', region: null };
    expect(linkageReducer(state, { type: 'set', selection: { service: 'gateway' } })).toBe(state);
  });

  it('supports partial set actions', () => {
    const state = linkageReducer({ service: 'gateway', region: 'east' }, { type: 'set', selection: { region: null } });
    expect(state).toEqual({ service: 'gateway', region: null });
  });
});

describe('matchesSelection / filterEvents', () => {
  it('treats global records as matching any selection', () => {
    expect(matchesSelection(null, null, { service: 'gateway', region: 'east' })).toBe(true);
    expect(matchesSelection('gateway', null, { service: 'gateway', region: 'east' })).toBe(true);
    expect(matchesSelection('ledger', null, { service: 'gateway', region: 'east' })).toBe(false);
  });

  it('filters events strictly on service and region', () => {
    const events = [
      makeEvent({ id: 1, service: 'gateway', region: 'east' }),
      makeEvent({ id: 2, service: 'gateway', region: 'eu' }),
      makeEvent({ id: 3, service: 'ledger', region: 'east' }),
    ];
    expect(filterEvents(events, emptySelection)).toEqual(events);
    expect(filterEvents(events, emptySelection)).not.toBe(events);
    expect(filterEvents(events, { service: 'gateway', region: null }).map((e) => e.id)).toEqual([1, 2]);
    expect(filterEvents(events, { service: 'gateway', region: 'east' }).map((e) => e.id)).toEqual([1]);
    expect(eventMatches(events[2]!, { service: null, region: 'east' })).toBe(true);
    expect(eventMatches(events[2]!, { service: null, region: 'eu' })).toBe(false);
  });
});

describe('sliceFrame', () => {
  it('returns frame totals when no selection is active', () => {
    const slice = sliceFrame(frame, emptySelection);
    expect(slice.count).toBe(frame.count);
    expect(slice.error).toBe(frame.error);
    expect(slice.throughput).toBe(frame.throughput);
    expect(slice.latency).toEqual(frame.latency);
    expect(slice.matchedCells).toBe(3);
  });

  it('slices by service, region and both', () => {
    const byService = sliceFrame(frame, { service: 'gateway', region: null });
    expect(byService.count).toBe(30);
    expect(byService.error).toBe(1);
    expect(byService.errorRate).toBeCloseTo(1 / 30, 3);
    expect(byService.throughput).toBe(60); // 30 events / 0.5 s bucket
    expect(byService.latency.avg).toBe(60); // (40*20 + 100*10) / 30
    expect(byService.latency.p95).toBe(120); // (80*20 + 200*10) / 30
    expect(Object.keys(byService.regions).sort()).toEqual(['east', 'eu']);
    expect(byService.services.gateway?.count).toBe(30);

    const byRegion = sliceFrame(frame, { service: null, region: 'east' });
    expect(byRegion.count).toBe(30);
    expect(byRegion.error).toBe(3);
    expect(byRegion.errorRate).toBeCloseTo(0.1, 3);
    expect(Object.keys(byRegion.services).sort()).toEqual(['gateway', 'ledger']);

    const both = sliceFrame(frame, { service: 'gateway', region: 'east' });
    expect(both.count).toBe(20);
    expect(both.error).toBe(1);
    expect(both.latency.p95).toBe(80);
    expect(both.matchedCells).toBe(1);
  });

  it('returns a zero slice when the combination has no traffic', () => {
    const empty = sliceFrame(frame, { service: 'ledger', region: 'eu' });
    expect(empty.count).toBe(0);
    expect(empty.errorRate).toBe(0);
    expect(empty.throughput).toBe(0);
    expect(empty.latency).toEqual({ avg: 0, p50: 0, p95: 0, p99: 0 });
    expect(empty.matchedCells).toBe(0);
  });

  it('only stores valid joint cells', () => {
    expect(Object.keys(frame.cells)).toEqual(Object.values(CELLS).map((_, index) => Object.keys(CELLS)[index]));
    expect(frame.cells[cellKey('gateway', 'east')]?.count).toBe(20);
  });
});

describe('alerts under selection', () => {
  const alerts = [
    makeAlert({ id: 'a1', ts: 100, frameSeq: 1, service: null, severity: 'warning' }),
    makeAlert({ id: 'a2', ts: 200, frameSeq: 2, service: 'ledger', severity: 'critical' }),
    makeAlert({ id: 'a3', ts: 300, frameSeq: 3, service: 'gateway', severity: 'info', rule: 'recovery' }),
    makeAlert({ id: 'a4', ts: 400, frameSeq: 4, service: 'ledger', severity: 'warning' }),
  ];

  it('keeps global alerts when filtering by service', () => {
    expect(alertMatches(alerts[0]!, { service: 'ledger', region: null })).toBe(true);
    expect(alertMatches(alerts[2]!, { service: 'ledger', region: null })).toBe(false);
  });

  it('returns alerts newest first, respecting cursor time and limit', () => {
    expect(sliceAlerts(alerts, emptySelection, null).map((a) => a.id)).toEqual(['a4', 'a3', 'a2', 'a1']);
    expect(sliceAlerts(alerts, emptySelection, 250).map((a) => a.id)).toEqual(['a2', 'a1']);
    expect(sliceAlerts(alerts, emptySelection, null, 2).map((a) => a.id)).toEqual(['a4', 'a3']);
    expect(sliceAlerts(alerts, { service: 'ledger', region: null }, null).map((a) => a.id)).toEqual(['a4', 'a2', 'a1']);
  });
});

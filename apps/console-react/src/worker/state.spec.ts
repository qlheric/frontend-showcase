import { describe, expect, it } from 'vitest';
import { makeAlert, makeEvent, makeFrame } from '@/test/factories';
import {
  applyFramePacket,
  createInitialStreamState,
  materialiseSeedAlerts,
  type StreamLimits,
} from './state';
import type { FramePacket } from './engine';

const limits: StreamLimits = { frameCapacity: 3, eventCapacity: 5, alertCapacity: 2 };

function packet(frameSeq: number, eventCount = 3, alerts = 0): FramePacket {
  return {
    frame: makeFrame({ seq: frameSeq }),
    events: Array.from({ length: eventCount }, (_, index) =>
      makeEvent({ id: frameSeq * 1000 + index, frameSeq }),
    ),
    alerts: Array.from({ length: alerts }, (_, index) =>
      makeAlert({ id: `alert-${frameSeq}-${index}`, frameSeq, ts: frameSeq * 500 }),
    ),
  };
}

describe('materialiseSeedAlerts', () => {
  it('resolves agoMs against the start time, clears frameSeq and sorts ascending', () => {
    const alerts = materialiseSeedAlerts(
      [
        { ...makeAlert({ id: 'newer' }), agoMs: 10_000 },
        { ...makeAlert({ id: 'older' }), agoMs: 90_000 },
      ],
      1_000_000,
    );
    expect(alerts.map((alert) => alert.id)).toEqual(['older', 'newer']);
    expect(alerts[0]).toMatchObject({ ts: 910_000, frameSeq: null });
    expect(alerts[1]).toMatchObject({ ts: 990_000, frameSeq: null });
  });
});

describe('createInitialStreamState', () => {
  it('starts empty apart from seeded alerts', () => {
    const seed = [makeAlert({ id: 's1', ts: 200 }), makeAlert({ id: 's2', ts: 100 })];
    const state = createInitialStreamState(seed, limits);
    expect(state.frames).toEqual([]);
    expect(state.events).toEqual([]);
    expect(state.alerts.map((alert) => alert.id)).toEqual(['s2', 's1']);
    expect(state.version).toBe(0);
    expect(state.framesReceived).toBe(0);
  });
});

describe('applyFramePacket', () => {
  it('appends bounded frames, events and alerts and tracks counters', () => {
    let state = createInitialStreamState([makeAlert({ id: 'seed', ts: 1 })], limits);

    state = applyFramePacket(state, packet(1, 4, 0), limits);
    expect(state.frames.map((frame) => frame.seq)).toEqual([1]);
    expect(state.events.map((event) => event.id)).toEqual([1000, 1001, 1002, 1003]);
    expect(state.framesReceived).toBe(1);
    expect(state.eventsReceived).toBe(4);
    expect(state.version).toBe(1);

    state = applyFramePacket(state, packet(2, 4, 1), limits);
    // capacity 5 events: keeps the newest 5 of the 8 received so far
    expect(state.events.map((event) => event.id)).toEqual([1003, 2000, 2001, 2002, 2003]);
    expect(state.alerts.map((alert) => alert.id)).toEqual(['seed', 'alert-2-0']);

    state = applyFramePacket(state, packet(3, 4, 2), limits);
    expect(state.frames.map((frame) => frame.seq)).toEqual([1, 2, 3]);
    expect(state.framesReceived).toBe(3);
    expect(state.eventsReceived).toBe(12);
    expect(state.version).toBe(3);

    state = applyFramePacket(state, packet(4, 4, 2), limits);
    expect(state.frames.map((frame) => frame.seq)).toEqual([2, 3, 4]);
    expect(state.alerts.map((alert) => alert.id)).toEqual(['alert-4-0', 'alert-4-1']);
    expect(state.alerts.length).toBeLessThanOrEqual(limits.alertCapacity);
  });

  it('does not mutate the previous state', () => {
    const initial = createInitialStreamState([], limits);
    const next = applyFramePacket(initial, packet(1), limits);
    expect(initial.frames).toEqual([]);
    expect(initial.events).toEqual([]);
    expect(next).not.toBe(initial);
  });
});

import { describe, expect, it } from 'vitest';
import { DEFAULT_SEED, REGIONS, SERVICES, THRESHOLDS } from '@/domain/catalog';
import type { Frame, StreamEvent } from '@/domain/types';
import { createStreamEngine } from './engine';
import type { WorkerInitConfig } from './protocol';

const START_AT = 1_700_000_000_000;

function makeConfig(overrides: Partial<WorkerInitConfig> = {}): WorkerInitConfig {
  return {
    seed: DEFAULT_SEED,
    frameMs: 500,
    eventsPerSecond: 160,
    frameCapacity: 600,
    eventCapacity: 6000,
    alertCapacity: 160,
    services: [...SERVICES],
    regions: [...REGIONS],
    thresholds: THRESHOLDS,
    startAt: START_AT,
    ...overrides,
  };
}

describe('createStreamEngine', () => {
  it('is deterministic for a given seed and config', () => {
    const a = createStreamEngine(makeConfig());
    const b = createStreamEngine(makeConfig());
    for (let i = 0; i < 6; i += 1) {
      expect(a.nextFrame()).toEqual(b.nextFrame());
    }
  });

  it('chains buckets contiguously and emits consistent aggregates', () => {
    const engine = createStreamEngine(makeConfig());
    let expectedFrom = START_AT;

    for (let seq = 0; seq < 12; seq += 1) {
      const packet = engine.nextFrame();
      const { frame, events } = packet;

      expect(frame.seq).toBe(seq);
      expect(frame.from).toBe(expectedFrom);
      expect(frame.t).toBe(expectedFrom + 500);
      expectedFrom = frame.t;

      expect(events.length).toBeGreaterThan(0);
      expect(frame.count).toBe(events.length);
      expect(frame.count).toBe(frame.ok + frame.degraded + frame.error);
      expect(frame.throughput).toBeCloseTo(events.length / 0.5, 1);

      const sumService = Object.values(frame.services).reduce((sum, group) => sum + group.count, 0);
      const sumRegion = Object.values(frame.regions).reduce((sum, group) => sum + group.count, 0);
      const sumCells = Object.values(frame.cells).reduce((sum, group) => sum + group.count, 0);
      expect(sumService).toBe(frame.count);
      expect(sumRegion).toBe(frame.count);
      expect(sumCells).toBe(frame.count);

      for (const event of events) {
        expect(event.frameSeq).toBe(seq);
        expect(event.ts).toBeGreaterThanOrEqual(frame.from);
        expect(event.ts).toBeLessThan(frame.t);
      }
    }
  });

  it('keeps event ids strictly increasing across frames', () => {
    const engine = createStreamEngine(makeConfig());
    const ids: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      for (const event of engine.nextFrame().events) ids.push(event.id);
    }
    for (let i = 1; i < ids.length; i += 1) {
      expect(ids[i]!).toBeGreaterThan(ids[i - 1]!);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('produces warning or critical alerts during the forced incident episode', () => {
    const engine = createStreamEngine(makeConfig());
    const all = [];
    let events = 0;
    for (let i = 0; i < 40; i += 1) {
      const packet = engine.nextFrame();
      all.push(...packet.alerts);
      events += packet.events.length;
    }
    const significant = all.filter((alert) => alert.severity !== 'info');
    expect(significant.length).toBeGreaterThan(0);
    expect(new Set(all.map((alert) => alert.id)).size).toBe(all.length);
    for (const alert of all) {
      expect(alert.frameSeq).not.toBeNull();
      expect(alert.ts).toBeGreaterThan(START_AT);
    }
    expect(events).toBeGreaterThan(1000);
  });

  it('retains bounded rings of frames, events and alerts', () => {
    const engine = createStreamEngine(makeConfig({ frameCapacity: 4, eventCapacity: 30, alertCapacity: 2 }));
    const lastFrames: Frame[] = [];
    const lastEvents: StreamEvent[] = [];
    for (let i = 0; i < 10; i += 1) {
      const packet = engine.nextFrame();
      lastFrames.push(packet.frame);
      lastEvents.push(...packet.events);
    }

    const frames = engine.recentFrames();
    expect(frames).toHaveLength(4);
    expect(frames.map((frame) => frame.seq)).toEqual([6, 7, 8, 9]);
    expect(engine.recentFrames(2).map((frame) => frame.seq)).toEqual([8, 9]);

    const events = engine.recentEvents();
    expect(events).toHaveLength(30);
    expect(events).toEqual(lastEvents.slice(-30));

    // Alerts may be empty in some short windows; length never exceeds capacity.
    expect(engine.recentAlerts().length).toBeLessThanOrEqual(2);
    expect(engine.recentAlerts(10).length).toBeLessThanOrEqual(2);
  });
});

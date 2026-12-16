import { describe, expect, it } from 'vitest';
import { aggregateBucket } from './aggregate';
import { REGIONS, SERVICES, THRESHOLDS } from './catalog';
import { EPISODE_MS, generateBucket, incidentForSlot } from './generate';
import { deriveAlerts } from './alerts';

const ORIGIN = 1_700_000_000_000;
const FRAME_MS = 500;

function bucketAt(seq: number, seed = 20261217) {
  const from = ORIGIN + seq * FRAME_MS;
  return generateBucket({
    seed,
    seq,
    from,
    to: from + FRAME_MS,
    eventsPerSecond: 160,
    services: SERVICES,
    regions: REGIONS,
    origin: ORIGIN,
  });
}

describe('incidentForSlot', () => {
  it('keeps slot 0 calm and forces an incident in slot 1', () => {
    expect(incidentForSlot(20261217, 0, SERVICES)).toBeNull();
    const incident = incidentForSlot(20261217, 1, SERVICES);
    expect(incident).not.toBeNull();
    expect(['error-surge', 'latency-spike', 'traffic-drop']).toContain(incident?.kind);
  });

  it('is deterministic per seed and slot', () => {
    const a = incidentForSlot(42, 5, SERVICES);
    const b = incidentForSlot(42, 5, SERVICES);
    expect(a).toEqual(b);
    expect(EPISODE_MS).toBeGreaterThan(FRAME_MS);
  });
});

describe('generateBucket', () => {
  it('reproduces identical events for identical inputs', () => {
    const first = bucketAt(3);
    const second = bucketAt(3);
    expect(first).toEqual(second);
    expect(first.length).toBeGreaterThan(0);
  });

  it('produces different data for different seeds and buckets', () => {
    const a = bucketAt(3, 20261217);
    const b = bucketAt(3, 99);
    expect(a).not.toEqual(b);
    expect(bucketAt(3)).not.toEqual(bucketAt(4));
  });

  it('assigns unique, ordered ids and timestamps inside the bucket', () => {
    const seq = 12;
    const from = ORIGIN + seq * FRAME_MS;
    const events = bucketAt(seq);
    const ids = new Set(events.map((event) => event.id));
    expect(ids.size).toBe(events.length);
    expect(new Set(events.map((event) => event.traceId)).size).toBe(events.length);

    for (let i = 0; i < events.length; i += 1) {
      const event = events[i]!;
      expect(event.ts).toBeGreaterThanOrEqual(from);
      expect(event.ts).toBeLessThan(from + FRAME_MS);
      expect(event.frameSeq).toBe(seq);
      expect(event.latencyMs).toBeGreaterThan(0);
      expect(event.bytes).toBeGreaterThan(0);
      if (i > 0) {
        expect(event.ts).toBeGreaterThanOrEqual(events[i - 1]!.ts);
        expect(event.id).toBeGreaterThan(events[i - 1]!.id);
      }
    }
  });

  it('raises the error rate of the affected service during an error-surge episode', () => {
    // Find a slot with an error surge for the default seed.
    let slot = -1;
    let service: string | null = null;
    for (let candidate = 1; candidate < 200; candidate += 1) {
      const incident = incidentForSlot(20261217, candidate, SERVICES);
      if (incident?.kind === 'error-surge') {
        slot = candidate;
        service = incident.service;
        break;
      }
    }
    expect(slot).toBeGreaterThan(0);
    expect(service).not.toBeNull();

    const calmSeq = 0;
    const surgeSeq = Math.floor((slot * EPISODE_MS) / FRAME_MS) + 1;
    const calm = aggregateBucket(bucketAt(calmSeq), calmSeq, ORIGIN, ORIGIN + FRAME_MS);
    const from = ORIGIN + surgeSeq * FRAME_MS;
    const surge = aggregateBucket(bucketAt(surgeSeq), surgeSeq, from, from + FRAME_MS);

    const calmRate = calm.services[service as string]?.errorRate ?? 0;
    const surgeRate = surge.services[service as string]?.errorRate ?? 0;
    expect(surgeRate).toBeGreaterThan(calmRate + 0.1);
    expect(surgeRate).toBeGreaterThan(THRESHOLDS.serviceErrorRateWarn);
    expect(calm.count).toBeGreaterThan(40);
  });

  it('produces at least one alert within the first 20 seconds', () => {
    let previous = null;
    let alerts = 0;
    for (let seq = 0; seq < 40; seq += 1) {
      const from = ORIGIN + seq * FRAME_MS;
      const events = bucketAt(seq);
      const frame = aggregateBucket(events, seq, from, from + FRAME_MS);
      const produced = deriveAlerts(frame, previous, {
        thresholds: THRESHOLDS,
        expectedRate: 160,
        services: SERVICES,
      });
      alerts += produced.filter((alert) => alert.severity !== 'info').length;
      previous = frame;
    }
    expect(alerts).toBeGreaterThan(0);
  });
});

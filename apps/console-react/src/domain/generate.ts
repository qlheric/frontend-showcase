import { EVENTS_PER_SLOT } from './catalog';
import { hashSeed, mulberry32, pickWeighted, randomTraceId } from './rng';
import type { EventStatus, RegionDef, ServiceDef, StreamEvent } from './types';

/**
 * Deterministic telemetry generator.
 *
 * The generator is a pure function of (seed, bucket index, time window): no
 * hidden state, so the worker, tests and replays always agree. Incidents are
 * scheduled in fixed 12 s "episodes" derived from the run's origin timestamp,
 * which produces the bursts that drive alerts and chart linkage.
 */

export const EPISODE_MS = 12_000;

export type IncidentKind = 'error-surge' | 'latency-spike' | 'traffic-drop';

export interface Incident {
  kind: IncidentKind;
  /** Affected service; null for global incidents (traffic-drop). */
  service: string | null;
  /** 0..1 strength of the incident. */
  intensity: number;
  slot: number;
}

export interface BucketInput {
  seed: number;
  seq: number;
  from: number;
  to: number;
  eventsPerSecond: number;
  services: readonly ServiceDef[];
  regions: readonly RegionDef[];
  /** Timestamp when the run started; anchors the episode schedule. */
  origin: number;
}

/** Deterministic incident for an episode slot. Slot 0 is calm, slot 1 is always an incident. */
export function incidentForSlot(
  seed: number,
  slot: number,
  services: readonly ServiceDef[],
): Incident | null {
  if (slot <= 0 || services.length === 0) return null;
  const next = mulberry32(hashSeed(seed, 'episode', slot));
  const roll = next();
  const forced = slot === 1;
  if (!forced && roll > 0.42) return null;

  const kindRoll = next();
  let kind: IncidentKind;
  let intensity: number;
  let service: string | null;

  if (kindRoll < 0.42) {
    kind = 'error-surge';
    intensity = 0.6 + next() * 0.4;
    service = pickWeighted(services, next()).id;
  } else if (kindRoll < 0.8) {
    kind = 'latency-spike';
    intensity = 0.6 + next() * 0.4;
    service = pickWeighted(services, next()).id;
  } else {
    kind = 'traffic-drop';
    intensity = 0.7 + next() * 0.3;
    service = null;
  }

  return { kind, service, intensity, slot };
}

function incidentAt(
  seed: number,
  slot: number,
  services: readonly ServiceDef[],
): Incident | null {
  return incidentForSlot(seed, slot, services);
}

/** Generate all events for one bucket [`from`, `to`). Pure and deterministic. */
export function generateBucket(input: BucketInput): StreamEvent[] {
  const { seed, seq, from, to, eventsPerSecond, services, regions, origin } = input;
  const durationMs = Math.max(1, to - from);
  const durationSec = durationMs / 1000;
  const mid = from + Math.floor(durationMs / 2);
  const elapsed = Math.max(0, mid - origin);
  const slot = Math.floor(elapsed / EPISODE_MS);
  const incident = incidentAt(seed, slot, services);

  const next = mulberry32(hashSeed(seed, 'bucket', seq));
  const wave = 1 + 0.16 * Math.sin(elapsed / 17_000 + 0.6);

  let rate = eventsPerSecond * wave;
  if (incident?.kind === 'traffic-drop') {
    rate *= 1 - 0.72 * incident.intensity;
  }
  const count = Math.min(EVENTS_PER_SLOT - 1, Math.max(1, Math.round(rate * durationSec)));

  const drafts: Array<Omit<StreamEvent, 'id' | 'frameSeq'>> = [];
  for (let i = 0; i < count; i += 1) {
    const region = pickWeighted(regions, next());
    const service = pickWeighted(services, next());

    let status: EventStatus = 'ok';
    const roll = next();
    const affected = incident !== null && incident.service === service.id;

    if (incident?.kind === 'error-surge' && affected) {
      if (roll < 0.3) status = 'error';
      else if (roll < 0.52) status = 'degraded';
    } else if (incident?.kind === 'latency-spike' && affected) {
      if (roll < 0.06) status = 'error';
      else if (roll < 0.32) status = 'degraded';
    } else {
      const jitter = next();
      if (jitter < 0.01) status = 'error';
      else if (jitter < 0.045) status = 'degraded';
    }

    let latency = (service.baseLatencyMs + region.baseLatencyMs) * (0.65 + next() * 0.95);
    if (status === 'degraded') latency = latency * 2.8 + 25 + next() * 40;
    else if (status === 'error') latency = latency * 1.4 + next() * 30;
    if (incident?.kind === 'latency-spike' && affected) {
      latency = latency * (3.4 + 4.2 * incident.intensity) + next() * 30;
    }

    const ts = from + Math.floor(next() * durationMs);
    const endpoint = service.endpoints[Math.floor(next() * service.endpoints.length)] ?? '/';
    const bytes = Math.round(320 + next() * next() * 28_000);
    const traceId = randomTraceId(next);

    drafts.push({
      ts,
      service: service.id,
      region: region.id,
      endpoint,
      status,
      latencyMs: Math.round(latency * 10) / 10,
      bytes,
      traceId,
    });
  }

  drafts.sort((a, b) => a.ts - b.ts);

  const baseId = seq * EVENTS_PER_SLOT;
  return drafts.map((draft, index) => ({
    ...draft,
    id: baseId + index,
    frameSeq: seq,
  }));
}

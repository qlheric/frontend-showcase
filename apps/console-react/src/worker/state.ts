import { appendBounded } from '@/domain/ring';
import type { Alert, Frame, SeedAlert, StreamEvent } from '@/domain/types';
import type { FramePacket } from './engine';

/**
 * Main-thread stream state. Receiving a packet only ever appends to bounded
 * arrays; everything else is derived by pure selectors from these rings.
 */

export interface StreamLimits {
  frameCapacity: number;
  eventCapacity: number;
  alertCapacity: number;
}

export interface StreamState {
  frames: Frame[];
  events: StreamEvent[];
  alerts: Alert[];
  /** Total frames / events received since the stream started. */
  framesReceived: number;
  eventsReceived: number;
  /** Increments on every applied packet. */
  version: number;
}

/** Resolve seeded historical alerts against the stream start time. */
export function materialiseSeedAlerts(seedAlerts: readonly SeedAlert[], startAt: number): Alert[] {
  return seedAlerts
    .map(({ agoMs, ...rest }): Alert => ({ ...rest, ts: startAt - agoMs, frameSeq: null }))
    .sort((a, b) => a.ts - b.ts);
}

export function createInitialStreamState(
  seedAlerts: readonly Alert[] = [],
  limits?: StreamLimits,
): StreamState {
  const capacity = limits ? limits.alertCapacity : Math.max(seedAlerts.length, 1);
  const sorted = [...seedAlerts].sort((a, b) => a.ts - b.ts);
  return {
    frames: [],
    events: [],
    alerts: appendBounded([], sorted, capacity),
    framesReceived: 0,
    eventsReceived: 0,
    version: 0,
  };
}

export function applyFramePacket(
  state: StreamState,
  packet: FramePacket,
  limits: StreamLimits,
): StreamState {
  return {
    frames: appendBounded(state.frames, [packet.frame], limits.frameCapacity),
    events: appendBounded(state.events, packet.events, limits.eventCapacity),
    alerts: appendBounded(state.alerts, packet.alerts, limits.alertCapacity),
    framesReceived: state.framesReceived + 1,
    eventsReceived: state.eventsReceived + packet.events.length,
    version: state.version + 1,
  };
}

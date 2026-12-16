import { deriveAlerts } from '@/domain/alerts';
import { aggregateBucket } from '@/domain/aggregate';
import { generateBucket } from '@/domain/generate';
import { createRing, type Ring } from '@/domain/ring';
import type { Alert, Frame, StreamEvent } from '@/domain/types';
import type { WorkerInitConfig } from './protocol';

/**
 * Stream engine: turns a deterministic generator into a sequence of frames
 * plus bounded rings of frames / events / alerts. It has no Worker or DOM
 * dependencies, so the exact same code runs inside the Web Worker and in unit
 * tests without spinning one up.
 */

export interface FramePacket {
  frame: Frame;
  events: StreamEvent[];
  alerts: Alert[];
}

export interface StreamEngine {
  readonly config: WorkerInitConfig;
  /** Advance by one bucket and return the produced packet. */
  nextFrame(): FramePacket;
  /** Last `count` frames (oldest → newest), for late subscribers. */
  recentFrames(count?: number): Frame[];
  recentEvents(count?: number): StreamEvent[];
  recentAlerts(count?: number): Alert[];
}

export function createStreamEngine(config: WorkerInitConfig): StreamEngine {
  const frameRing: Ring<Frame> = createRing<Frame>(config.frameCapacity);
  const eventRing: Ring<StreamEvent> = createRing<StreamEvent>(config.eventCapacity);
  const alertRing: Ring<Alert> = createRing<Alert>(config.alertCapacity);

  let seq = 0;
  let lastT = config.startAt;
  let previousFrame: Frame | null = null;

  const alertContext = {
    thresholds: config.thresholds,
    expectedRate: config.eventsPerSecond,
    services: config.services,
  };

  function nextFrame(): FramePacket {
    const from = lastT;
    const to = from + config.frameMs;
    const frameSeq = seq;

    const events = generateBucket({
      seed: config.seed,
      seq: frameSeq,
      from,
      to,
      eventsPerSecond: config.eventsPerSecond,
      services: config.services,
      regions: config.regions,
      origin: config.startAt,
    });
    const frame = aggregateBucket(events, frameSeq, from, to);
    const alerts = deriveAlerts(frame, previousFrame, alertContext);

    frameRing.push(frame);
    for (const event of events) eventRing.push(event);
    for (const alert of alerts) alertRing.push(alert);

    previousFrame = frame;
    lastT = to;
    seq += 1;

    return { frame, events, alerts };
  }

  return {
    config,
    nextFrame,
    recentFrames: (count = frameRing.size) => frameRing.last(count),
    recentEvents: (count = eventRing.size) => eventRing.last(count),
    recentAlerts: (count = alertRing.size) => alertRing.last(count),
  };
}

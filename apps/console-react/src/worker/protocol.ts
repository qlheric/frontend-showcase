import type {
  Alert,
  Frame,
  RegionDef,
  ServiceDef,
  StreamConfig,
  StreamEvent,
  Thresholds,
} from '@/domain/types';

/** Everything the worker needs to start producing frames. */
export interface WorkerInitConfig extends StreamConfig {
  services: ServiceDef[];
  regions: RegionDef[];
  thresholds: Thresholds;
  /** Wall-clock timestamp of frame 0's bucket start. */
  startAt: number;
}

export type WorkerInbound = { type: 'init'; config: WorkerInitConfig };

export type WorkerOutbound =
  | { type: 'ready'; startAt: number; config: WorkerInitConfig }
  | { type: 'frame'; frame: Frame; events: StreamEvent[]; alerts: Alert[] }
  | { type: 'error'; message: string };

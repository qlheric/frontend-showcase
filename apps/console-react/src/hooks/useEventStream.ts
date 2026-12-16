import { useEffect, useMemo, useState } from 'react';
import type { Alert, BootstrapData, Frame, StreamEvent } from '@/domain/types';
import { createStreamClient } from '@/worker/client';
import {
  applyFramePacket,
  createInitialStreamState,
  materialiseSeedAlerts,
  type StreamLimits,
  type StreamState,
} from '@/worker/state';

export type StreamStatus = 'idle' | 'connecting' | 'streaming' | 'error';

export interface EventStream {
  status: StreamStatus;
  frames: Frame[];
  events: StreamEvent[];
  alerts: Alert[];
  framesReceived: number;
  eventsReceived: number;
  error: string | null;
  startAt: number | null;
}

const EMPTY_STATE: StreamState = createInitialStreamState();

/**
 * Subscribes to the stream Worker and maintains bounded frame / event / alert
 * rings on the main thread. Rendering never blocks on generation: the worker
 * aggregates off-thread and only posts one small packet per frame.
 */
export function useEventStream(bootstrap: BootstrapData | null): EventStream {
  const [state, setState] = useState<StreamState>(EMPTY_STATE);
  const [status, setStatus] = useState<StreamStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [startAt, setStartAt] = useState<number | null>(null);

  useEffect(() => {
    if (!bootstrap) return;

    const limits: StreamLimits = {
      frameCapacity: bootstrap.config.frameCapacity,
      eventCapacity: bootstrap.config.eventCapacity,
      alertCapacity: bootstrap.config.alertCapacity,
    };
    const startedAt = Date.now();

    setStartAt(startedAt);
    setError(null);
    setStatus('connecting');
    setState(
      createInitialStreamState(materialiseSeedAlerts(bootstrap.seedAlerts, startedAt), limits),
    );

    const client = createStreamClient();
    const unsubscribe = client.onMessage((message) => {
      if (message.type === 'ready') {
        setStatus((current) => (current === 'error' ? current : 'streaming'));
        return;
      }
      if (message.type === 'error') {
        setError(message.message);
        setStatus('error');
        return;
      }
      setStatus((current) => (current === 'error' ? current : 'streaming'));
      setState((previous) =>
        applyFramePacket(
          previous,
          { frame: message.frame, events: message.events, alerts: message.alerts },
          limits,
        ),
      );
    });

    client.start({
      ...bootstrap.config,
      services: bootstrap.services,
      regions: bootstrap.regions,
      thresholds: bootstrap.thresholds,
      startAt: startedAt,
    });

    return () => {
      unsubscribe();
      client.dispose();
    };
  }, [bootstrap]);

  return useMemo(
    () => ({
      status,
      frames: state.frames,
      events: state.events,
      alerts: state.alerts,
      framesReceived: state.framesReceived,
      eventsReceived: state.eventsReceived,
      error,
      startAt,
    }),
    [status, state, error, startAt],
  );
}

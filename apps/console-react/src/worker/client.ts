import type { WorkerInbound, WorkerInitConfig, WorkerOutbound } from './protocol';

/** Thin main-thread wrapper around the stream Worker. */

export interface StreamClient {
  start(config: WorkerInitConfig): void;
  onMessage(listener: (message: WorkerOutbound) => void): () => void;
  dispose(): void;
}

export function createStreamClient(): StreamClient {
  let worker: Worker | null = null;
  const listeners = new Set<(message: WorkerOutbound) => void>();

  const emit = (message: WorkerOutbound): void => {
    // Snapshot first: a listener may unsubscribe while the loop is running.
    const snapshot = [...listeners];
    for (const listener of snapshot) listener(message);
  };

  return {
    start(config: WorkerInitConfig): void {
      if (!worker) {
        worker = new Worker(new URL('./stream.worker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = (event: MessageEvent<WorkerOutbound>) => emit(event.data);
        worker.onerror = (event: ErrorEvent) => {
          emit({ type: 'error', message: event.message || 'Worker 运行失败' });
        };
      }
      const init: WorkerInbound = { type: 'init', config };
      worker.postMessage(init);
    },
    onMessage(listener): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispose(): void {
      worker?.terminate();
      worker = null;
      listeners.clear();
    },
  };
}

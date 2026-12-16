import { createStreamEngine } from './engine';
import type { WorkerInbound, WorkerOutbound } from './protocol';

/**
 * Dedicated Worker entry. Generates and aggregates the event stream off the
 * main thread and posts one cheap packet per frame (default: every 500 ms).
 *
 * The worker global is declared locally instead of pulling in the `webworker`
 * lib so this file type-checks cleanly next to DOM code under TypeScript 7.
 */

interface WorkerScope {
  postMessage(message: WorkerOutbound): void;
  onmessage: ((event: MessageEvent<WorkerInbound>) => void) | null;
}

const scope = self as unknown as WorkerScope;

let timer: ReturnType<typeof setInterval> | null = null;

scope.onmessage = (event: MessageEvent<WorkerInbound>) => {
  const message = event.data;
  if (!message || message.type !== 'init') return;

  try {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
    const engine = createStreamEngine(message.config);
    scope.postMessage({ type: 'ready', startAt: message.config.startAt, config: message.config });

    const tick = (): void => {
      try {
        const packet = engine.nextFrame();
        scope.postMessage({
          type: 'frame',
          frame: packet.frame,
          events: packet.events,
          alerts: packet.alerts,
        });
      } catch (error) {
        scope.postMessage({
          type: 'error',
          message: error instanceof Error ? error.message : String(error),
        });
      }
    };

    tick();
    timer = setInterval(tick, message.config.frameMs);
  } catch (error) {
    scope.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
};

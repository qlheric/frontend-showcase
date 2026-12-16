import type { BootstrapData, Runbook } from '@/domain/types';
import {
  BOOTSTRAP_PATH,
  buildBootstrapPayload,
  buildRunbookPayload,
  isBootstrapData,
  runbookPath,
} from './payload';

/**
 * HTTP client for the mock API. Every call degrades gracefully to the
 * deterministic local payload, so the console still boots when the service
 * worker is unavailable (e.g. static preview without SW support).
 */

export async function fetchBootstrap(signal?: AbortSignal): Promise<BootstrapData> {
  try {
    const response = await fetch(BOOTSTRAP_PATH, {
      signal,
      headers: { accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload: unknown = await response.json();
    if (!isBootstrapData(payload)) throw new Error('unexpected bootstrap payload');
    return payload;
  } catch (error) {
    if (signal?.aborted) throw error;
    return buildBootstrapPayload();
  }
}

export async function fetchRunbook(serviceId: string, signal?: AbortSignal): Promise<Runbook> {
  try {
    const response = await fetch(runbookPath(serviceId), {
      signal,
      headers: { accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = (await response.json()) as Partial<Runbook>;
    if (typeof payload.service !== 'string' || !Array.isArray(payload.steps)) {
      throw new Error('unexpected runbook payload');
    }
    return payload as Runbook;
  } catch (error) {
    if (signal?.aborted) throw error;
    return buildRunbookPayload(serviceId);
  }
}

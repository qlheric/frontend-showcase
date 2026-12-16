import {
  BOOTSTRAP_GENERATED_AT,
  DEFAULT_STREAM_CONFIG,
  REGIONS,
  SEED_ALERTS,
  SERVICES,
  THRESHOLDS,
  buildRunbook,
} from '@/domain/catalog';
import type { BootstrapData, Runbook } from '@/domain/types';

/** Pure payload builders shared by the MSW handlers and the client fallback. */

export const BOOTSTRAP_PATH = '/api/bootstrap';

export function runbookPath(serviceId: string): string {
  return `/api/runbooks/${encodeURIComponent(serviceId)}`;
}

export function buildBootstrapPayload(): BootstrapData {
  return {
    config: { ...DEFAULT_STREAM_CONFIG },
    services: SERVICES.map((service) => ({ ...service, endpoints: [...service.endpoints] })),
    regions: REGIONS.map((region) => ({ ...region })),
    thresholds: { ...THRESHOLDS },
    seedAlerts: SEED_ALERTS.map((alert) => ({ ...alert })),
    generatedAt: BOOTSTRAP_GENERATED_AT,
  };
}

export function buildRunbookPayload(serviceId: string): Runbook {
  const runbook = buildRunbook(serviceId);
  return { ...runbook, steps: [...runbook.steps], dependencies: [...runbook.dependencies] };
}

export function isBootstrapData(value: unknown): value is BootstrapData {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<BootstrapData>;
  return (
    typeof candidate.config === 'object' &&
    candidate.config !== null &&
    typeof candidate.config.frameMs === 'number' &&
    Array.isArray(candidate.services) &&
    candidate.services.length > 0 &&
    Array.isArray(candidate.regions) &&
    candidate.regions.length > 0 &&
    typeof candidate.thresholds === 'object' &&
    candidate.thresholds !== null &&
    Array.isArray(candidate.seedAlerts)
  );
}

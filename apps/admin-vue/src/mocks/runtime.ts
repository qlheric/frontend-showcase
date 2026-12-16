/**
 * Mutable runtime switches read by the MSW handlers and written by the mock store.
 * Kept outside Pinia so handlers and unit tests can configure it without an app instance.
 */
export type FailureMode = 'off' | 'periodic' | 'always';

export interface MockRuntimeConfig {
  latencyMs: number;
  failureMode: FailureMode;
  /** When true, list/dashboard endpoints return empty payloads. */
  empty: boolean;
}

export const LATENCY_OPTIONS = [0, 150, 400, 1200] as const;
export const FAILURE_MODES: readonly FailureMode[] = ['off', 'periodic', 'always'];

export const DEFAULT_MOCK_CONFIG: Readonly<MockRuntimeConfig> = {
  latencyMs: 350,
  failureMode: 'off',
  empty: false,
};

const config: MockRuntimeConfig = { ...DEFAULT_MOCK_CONFIG };
let requestCounter = 0;

export function isFailureMode(value: unknown): value is FailureMode {
  return value === 'off' || value === 'periodic' || value === 'always';
}

export function isLatencyOption(value: unknown): value is (typeof LATENCY_OPTIONS)[number] {
  return typeof value === 'number' && (LATENCY_OPTIONS as readonly number[]).includes(value);
}

export function configureMock(partial: Partial<MockRuntimeConfig>): void {
  if (partial.latencyMs !== undefined) config.latencyMs = partial.latencyMs;
  if (partial.failureMode !== undefined) config.failureMode = partial.failureMode;
  if (partial.empty !== undefined) config.empty = partial.empty;
}

export function getMockConfig(): Readonly<MockRuntimeConfig> {
  return config;
}

export function nextRequestCount(): number {
  requestCounter += 1;
  return requestCounter;
}

/** Restarts the periodic-failure cadence (called when mock settings are applied). */
export function resetRequestCounter(): void {
  requestCounter = 0;
}

/** Restores defaults and resets the periodic-failure counter (used by tests). */
export function resetMockRuntime(): void {
  Object.assign(config, DEFAULT_MOCK_CONFIG);
  requestCounter = 0;
}

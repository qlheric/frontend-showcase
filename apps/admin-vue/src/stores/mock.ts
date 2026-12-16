import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import {
  configureMock,
  DEFAULT_MOCK_CONFIG,
  isFailureMode,
  isLatencyOption,
  LATENCY_OPTIONS,
  type FailureMode,
  type MockRuntimeConfig,
} from '@/mocks/runtime';

export const MOCK_STORAGE_KEY = 'showcase.admin.mock';

function readStoredMockConfig(): MockRuntimeConfig {
  const fallback: MockRuntimeConfig = { ...DEFAULT_MOCK_CONFIG };
  try {
    const raw = localStorage.getItem(MOCK_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    const record = parsed as Record<string, unknown>;
    return {
      latencyMs: isLatencyOption(record.latencyMs) ? record.latencyMs : fallback.latencyMs,
      failureMode: isFailureMode(record.failureMode) ? record.failureMode : fallback.failureMode,
      empty: typeof record.empty === 'boolean' ? record.empty : fallback.empty,
    };
  } catch {
    return fallback;
  }
}

function persist(config: MockRuntimeConfig): void {
  try {
    localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage failures.
  }
}

export const useMockStore = defineStore('mock', () => {
  const initial = readStoredMockConfig();
  const latencyMs = ref<number>(initial.latencyMs);
  const failureMode = ref<FailureMode>(initial.failureMode);
  const empty = ref<boolean>(initial.empty);

  const config = computed<MockRuntimeConfig>(() => ({
    latencyMs: latencyMs.value,
    failureMode: failureMode.value,
    empty: empty.value,
  }));

  watch(
    config,
    (next) => {
      configureMock(next);
      persist(next);
    },
    { immediate: true },
  );

  function setLatency(value: number): void {
    if (isLatencyOption(value)) latencyMs.value = value;
  }

  function setFailureMode(value: FailureMode): void {
    if (isFailureMode(value)) failureMode.value = value;
  }

  function setEmpty(value: boolean): void {
    empty.value = value;
  }

  function reset(): void {
    latencyMs.value = DEFAULT_MOCK_CONFIG.latencyMs;
    failureMode.value = DEFAULT_MOCK_CONFIG.failureMode;
    empty.value = DEFAULT_MOCK_CONFIG.empty;
  }

  return {
    latencyMs,
    failureMode,
    empty,
    config,
    latencyOptions: LATENCY_OPTIONS,
    setLatency,
    setFailureMode,
    setEmpty,
    reset,
  };
});

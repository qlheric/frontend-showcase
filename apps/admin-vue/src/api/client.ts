import { pinia } from '@/stores';
import { useSessionStore } from '@/stores/session';
import type { ApiErrorBody } from './types';

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function roleHeaders(): Record<string, string> {
  try {
    const session = useSessionStore(pinia);
    return { 'x-role': session.role };
  } catch {
    return {};
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  params?: Record<string, string | undefined>;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let url = path;
  if (options.params) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(options.params)) {
      if (value !== undefined) search.set(key, value);
    }
    const query = search.toString();
    if (query) url += `?${query}`;
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...roleHeaders(),
  };
  let body: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(url, { method: options.method ?? 'GET', headers, body });
  } catch (cause) {
    throw new ApiError(0, cause instanceof Error ? cause.message : 'Network error', 'NETWORK_ERROR');
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const errorBody = (data ?? {}) as Partial<ApiErrorBody>;
    throw new ApiError(
      response.status,
      errorBody.message ?? `Request failed with status ${response.status}`,
      errorBody.code,
    );
  }

  return data as T;
}

export function apiGet<T>(path: string, params?: Record<string, string | undefined>): Promise<T> {
  return request<T>(path, { method: 'GET', params });
}

export function apiPost<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: 'POST', body });
}

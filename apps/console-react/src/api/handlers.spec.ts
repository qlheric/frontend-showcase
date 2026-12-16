import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { fetchBootstrap, fetchRunbook } from './client';
import { handlers } from './handlers';
import { BOOTSTRAP_PATH, buildBootstrapPayload, buildRunbookPayload, isBootstrapData } from './payload';

const server = setupServer(...handlers);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  vi.unstubAllGlobals();
});
afterAll(() => server.close());

function absolute(path: string): string {
  return new URL(path, window.location.href).toString();
}

describe('mock API handlers (msw/node)', () => {
  it('serves a deterministic bootstrap payload', async () => {
    const response = await fetch(absolute(BOOTSTRAP_PATH));
    expect(response.status).toBe(200);
    const payload: unknown = await response.json();
    expect(isBootstrapData(payload)).toBe(true);
    expect(payload).toEqual(buildBootstrapPayload());

    const again = await (await fetch(absolute(BOOTSTRAP_PATH))).json();
    expect(again).toEqual(payload);
  });

  it('serves runbooks per service', async () => {
    const response = await fetch(absolute('/api/runbooks/gateway'));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(buildRunbookPayload('gateway'));
  });
});

describe('bootstrap payload', () => {
  it('validates the payload shape', () => {
    expect(isBootstrapData(buildBootstrapPayload())).toBe(true);
    expect(isBootstrapData(null)).toBe(false);
    expect(isBootstrapData({ config: {} })).toBe(false);
  });

  it('returns fresh copies so callers cannot mutate the catalog', () => {
    const first = buildBootstrapPayload();
    first.services[0]!.weight = 999;
    expect(buildBootstrapPayload().services[0]?.weight).not.toBe(999);
  });
});

describe('API client fallback', () => {
  it('returns the deterministic payload when fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await expect(fetchBootstrap()).resolves.toEqual(buildBootstrapPayload());
    await expect(fetchRunbook('gateway')).resolves.toEqual(buildRunbookPayload('gateway'));
  });

  it('returns the deterministic payload when the response is not ok or malformed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('nope', { status: 503 })));
    await expect(fetchBootstrap()).resolves.toEqual(buildBootstrapPayload());

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ unexpected: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );
    await expect(fetchBootstrap()).resolves.toEqual(buildBootstrapPayload());
  });

  it('uses the API response when it is valid', async () => {
    const payload = buildBootstrapPayload();
    payload.seedAlerts = [];
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchBootstrap()).resolves.toEqual(payload);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const runbookMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ...buildRunbookPayload('ledger'), owner: '测试团队' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', runbookMock);
    await expect(fetchRunbook('ledger')).resolves.toMatchObject({ service: 'ledger', owner: '测试团队' });
  });

  it('rethrows abort errors instead of falling back', async () => {
    const controller = new AbortController();
    controller.abort();
    const abortError = new Error('aborted');
    const fetchMock = vi.fn().mockRejectedValue(abortError);
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchBootstrap(controller.signal)).rejects.toBe(abortError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

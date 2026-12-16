/**
 * Starts the MSW browser worker. Loaded dynamically from main.tsx so the mock
 * layer stays out of the application chunk. Returns false when service workers
 * are unavailable (the client then falls back to the deterministic payloads).
 */
export async function startMockApi(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return false;
  }
  try {
    const [{ setupWorker }, { handlers }] = await Promise.all([
      import('msw/browser'),
      import('./handlers'),
    ]);
    const worker = setupWorker(...handlers);
    await worker.start({
      quiet: true,
      onUnhandledFrame: 'bypass',
      serviceWorker: { url: '/mockServiceWorker.js' },
    });
    return true;
  } catch (error) {
    console.warn('[pulse] MSW 启动失败，改用内置确定性数据。', error);
    return false;
  }
}

import '@showcase/tokens/tokens.css';
import '@showcase/ui-vue/style.css';
import '@/styles/app.css';
import { createApp } from 'vue';
import { PiniaColada } from '@pinia/colada';
import App from './App.vue';
import { i18n } from '@/i18n';
import { syncUiLabels } from '@/i18n/uiLabels';
import { createAppRouter } from '@/router';
import { pinia } from '@/stores';

/**
 * Starts the MSW browser worker before the app mounts so every `/api/*` call is
 * intercepted by the Service Worker and never reaches the network. Skipped in
 * unit tests (happy-dom) and environments without Service Worker support.
 */
async function enableMocking(): Promise<void> {
  if (
    import.meta.env.MODE === 'test' ||
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return;
  }
  try {
    const { worker } = await import('./mocks/browser');
    await worker.start({
      onUnhandledFrame: 'bypass',
      quiet: true,
      serviceWorker: { url: '/mockServiceWorker.js' },
    });
  } catch (error) {
    console.error('[mock] Failed to start the mock Service Worker', error);
  }
}

async function bootstrap(): Promise<void> {
  await enableMocking();
  syncUiLabels();
  const app = createApp(App);
  app.use(pinia);
  app.use(PiniaColada);
  app.use(i18n);
  app.use(createAppRouter(pinia));
  app.mount('#app');
}

void bootstrap();

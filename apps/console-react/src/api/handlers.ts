import { HttpResponse, delay, http } from 'msw';
import { BOOTSTRAP_PATH, buildBootstrapPayload, buildRunbookPayload } from './payload';

/**
 * Mock HTTP surface (MSW 3). The app never talks to a real backend: the
 * service worker answers /api/* in the browser and `setupServer` answers the
 * same handlers in unit tests.
 */

export const handlers = [
  http.get(BOOTSTRAP_PATH, async () => {
    await delay(40);
    return HttpResponse.json(buildBootstrapPayload());
  }),
  http.get('/api/runbooks/:service', async ({ params }) => {
    const service = typeof params.service === 'string' ? params.service : '';
    if (!service) {
      return HttpResponse.json({ error: 'missing service' }, { status: 400 });
    }
    await delay(70);
    return HttpResponse.json(buildRunbookPayload(service));
  }),
];

import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

/** Browser Service Worker that serves every /api/* request from the deterministic mock data. */
export const worker = setupWorker(...handlers);

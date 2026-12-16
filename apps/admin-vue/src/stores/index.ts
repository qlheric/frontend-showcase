import { createPinia } from 'pinia';

/** Application Pinia instance (imported by modules outside component setup, e.g. the API client). */
export const pinia = createPinia();

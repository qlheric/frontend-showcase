import { PiniaColada } from '@pinia/colada';
import { createPinia, type Pinia } from 'pinia';
import type { Plugin } from 'vue';
import { i18n } from '@/i18n';

export function createTestPinia(): Pinia {
  return createPinia();
}

/** Shared plugins for component tests: fresh Pinia, Pinia Colada, and the app i18n instance. */
export function testPlugins(pinia: Pinia): Plugin[] {
  return [pinia, PiniaColada as Plugin, i18n as unknown as Plugin];
}

/** Resets shared i18n state so component tests are independent of ordering. */
export function setTestLocale(locale: 'zh-CN' | 'en-US'): void {
  i18n.global.locale.value = locale;
}

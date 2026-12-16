import { setUiLabels } from '@showcase/ui-vue';
import { i18n } from './index';

/**
 * Pushes the active app locale into the strings `@showcase/ui-vue` owns —
 * command palette hints, toast / dialog labels and prop fallbacks. Call it at
 * bootstrap and whenever the locale changes so an English UI never shows the
 * library's built-in Chinese defaults.
 */
export function syncUiLabels(): void {
  const t = i18n.global.t;

  setUiLabels({
    commandPlaceholder: t('command.placeholder'),
    commandEmpty: t('command.empty'),
    commandAriaLabel: t('command.title'),
    commandHintMove: t('command.hints.move'),
    commandHintSelect: t('command.hints.select'),
    commandHintClose: t('command.hints.close'),
    dialogAriaLabel: t('common.dialog'),
    dialogClose: t('common.close'),
    selectPlaceholder: t('common.selectPlaceholder'),
    tabsAriaLabel: t('common.tabs'),
    toastRegion: t('toast.region'),
    toastClose: t('toast.close'),
  });
}

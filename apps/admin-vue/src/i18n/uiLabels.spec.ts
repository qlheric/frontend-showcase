import { afterEach, describe, expect, it } from 'vitest';
import { resetUiLabels, uiLabels } from '@showcase/ui-vue';
import { i18n } from './index';
import { syncUiLabels } from './uiLabels';

describe('syncUiLabels', () => {
  afterEach(() => {
    i18n.global.locale.value = 'zh-CN';
    resetUiLabels();
  });

  it('pushes the active locale into the shared component labels', () => {
    i18n.global.locale.value = 'en-US';
    syncUiLabels();

    expect(uiLabels.toastRegion).toBe('Notifications');
    expect(uiLabels.toastClose).toBe('Dismiss notification');
    expect(uiLabels.commandHintClose).toBe('Close');
    expect(uiLabels.commandAriaLabel).toBe('Command palette');
    expect(uiLabels.selectPlaceholder).toBe('Select an option');
    expect(uiLabels.tabsAriaLabel).toBe('Tabs');
  });

  it('follows a locale switch back to Chinese', () => {
    i18n.global.locale.value = 'en-US';
    syncUiLabels();

    i18n.global.locale.value = 'zh-CN';
    syncUiLabels();

    expect(uiLabels.toastRegion).toBe('通知');
    expect(uiLabels.commandHintMove).toBe('移动');
    expect(uiLabels.dialogClose).toBe('关闭');
  });
});

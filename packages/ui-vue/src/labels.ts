import { reactive } from 'vue';

/**
 * Strings owned by the library itself.
 *
 * The defaults are Chinese; an application that localizes its own copy calls
 * `setUiLabels()` once at bootstrap — and again whenever its locale changes —
 * so the strings the components own (command palette hints, dialog / toast
 * labels, prop fallbacks) follow the app locale instead of leaking the default
 * language into an otherwise English UI. Explicit props always win.
 */
export interface UiLabels {
  commandPlaceholder: string;
  commandEmpty: string;
  commandAriaLabel: string;
  commandHintMove: string;
  commandHintSelect: string;
  commandHintClose: string;
  dialogAriaLabel: string;
  dialogClose: string;
  selectPlaceholder: string;
  tabsAriaLabel: string;
  toastRegion: string;
  toastClose: string;
}

export const defaultUiLabels: Readonly<UiLabels> = Object.freeze({
  commandPlaceholder: '搜索命令…',
  commandEmpty: '没有匹配的命令',
  commandAriaLabel: '命令面板',
  commandHintMove: '移动',
  commandHintSelect: '选择',
  commandHintClose: '关闭',
  dialogAriaLabel: '对话框',
  dialogClose: '关闭',
  selectPlaceholder: '请选择',
  tabsAriaLabel: '标签页',
  toastRegion: '通知',
  toastClose: '关闭通知',
});

/** Reactive label store read by the components at render time. */
export const uiLabels: UiLabels = reactive({ ...defaultUiLabels });

export function setUiLabels(labels: Partial<UiLabels>): void {
  Object.assign(uiLabels, labels);
}

export function resetUiLabels(): void {
  Object.assign(uiLabels, defaultUiLabels);
}

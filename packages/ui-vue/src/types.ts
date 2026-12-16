/** Shared public types for @showcase/ui-vue. */

export type Size = 'sm' | 'md' | 'lg';

export type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
  description?: string;
}

export interface RadioOption {
  value: string;
  label: string;
  disabled?: boolean;
  description?: string;
}

export interface TabItem {
  value: string;
  label: string;
  disabled?: boolean;
  badge?: string | number;
}

export interface CommandItem {
  id: string;
  label: string;
  description?: string;
  group?: string;
  shortcut?: string[];
  disabled?: boolean;
  keywords?: string[];
}

export type ToastTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastInput {
  id?: string;
  title: string;
  description?: string;
  tone?: ToastTone;
  duration?: number;
  dismissible?: boolean;
  action?: ToastAction;
}

export interface ToastRecord extends Required<Pick<ToastInput, 'id' | 'title' | 'tone' | 'dismissible'>> {
  description?: string;
  duration: number;
  action?: ToastAction;
  createdAt: number;
}

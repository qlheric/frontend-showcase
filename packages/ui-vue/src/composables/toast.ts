import { readonly, ref } from 'vue';
import type { ToastInput, ToastRecord } from '../types';

/**
 * Framework-agnostic toast queue.
 *
 * - The queue is a module singleton so toasts survive component unmounts.
 * - Timers are owned here (not in components) so pausing on hover/focus and
 *   dismissal stay consistent across viewports.
 * - `duration: 0` keeps a toast until it is dismissed explicitly.
 */

const DEFAULT_DURATION = 5000;

const toasts = ref<ToastRecord[]>([]);
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const paused = new Set<string>();
let counter = 0;

function nextId(): string {
  counter += 1;
  return `ui-toast-${Date.now().toString(36)}-${counter}`;
}

function clearTimer(id: string): void {
  const timer = timers.get(id);
  if (timer) {
    clearTimeout(timer);
    timers.delete(id);
  }
}

function startTimer(toast: ToastRecord): void {
  clearTimer(toast.id);
  if (toast.duration <= 0) return;
  timers.set(
    toast.id,
    setTimeout(() => dismissToast(toast.id), toast.duration),
  );
}

export function addToast(input: ToastInput): string {
  const record: ToastRecord = {
    id: input.id ?? nextId(),
    title: input.title,
    description: input.description,
    tone: input.tone ?? 'neutral',
    duration: input.duration ?? DEFAULT_DURATION,
    dismissible: input.dismissible ?? true,
    action: input.action,
    createdAt: Date.now(),
  };

  const existing = toasts.value.findIndex((toast) => toast.id === record.id);
  if (existing >= 0) {
    toasts.value.splice(existing, 1, record);
  } else {
    toasts.value.push(record);
  }
  paused.delete(record.id);
  startTimer(record);
  return record.id;
}

export function dismissToast(id: string): void {
  clearTimer(id);
  paused.delete(id);
  toasts.value = toasts.value.filter((toast) => toast.id !== id);
}

export function clearToasts(): void {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  paused.clear();
  toasts.value = [];
}

export function pauseToast(id: string): void {
  clearTimer(id);
  paused.add(id);
}

export function resumeToast(id: string): void {
  if (!paused.has(id)) return;
  paused.delete(id);
  const toast = toasts.value.find((item) => item.id === id);
  if (toast) startTimer(toast);
}

export function useToast() {
  return {
    toasts: readonly(toasts),
    add: addToast,
    dismiss: dismissToast,
    clear: clearToasts,
    pause: pauseToast,
    resume: resumeToast,
  };
}

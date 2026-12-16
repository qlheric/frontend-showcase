import { inject, provide, type ComputedRef, type InjectionKey } from 'vue';

/**
 * Context published by `<UiField>` so that form controls can associate
 * themselves with the field label and its hint/error text without the
 * consumer wiring `id` / `aria-describedby` by hand.
 */
export interface FieldContext {
  inputId: ComputedRef<string>;
  labelId: ComputedRef<string | undefined>;
  describedBy: ComputedRef<string | undefined>;
  invalid: ComputedRef<boolean>;
}

export const fieldContextKey: InjectionKey<FieldContext> = Symbol('ui-field-context');

export function provideField(context: FieldContext): void {
  provide(fieldContextKey, context);
}

export function useFieldContext(): FieldContext | null {
  return inject(fieldContextKey, null);
}

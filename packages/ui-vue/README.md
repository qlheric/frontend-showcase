# @showcase/ui-vue

Token-driven Vue 3 component library built on [Reka UI](https://reka-ui.com/) headless primitives. Styling comes entirely from `@showcase/tokens` CSS variables, so components follow the active theme (`data-theme="dark" | "light"`) without any runtime theming code.

## Usage

```ts
import '@showcase/tokens/tokens.css';
import '@showcase/ui-vue/style.css';
import { UiButton, UiField, UiInput } from '@showcase/ui-vue';
```

```vue
<UiField label="联系邮箱" hint="用于接收审批通知" required>
  <UiInput v-model="email" type="email" />
</UiField>
```

`createShowcaseUI()` is available for global registration, but explicit imports are preferred — tree-shaking stays predictable and SSR bundlers do not have to resolve every component.

## Components

| Area    | Components                                                                 |
| ------- | -------------------------------------------------------------------------- |
| Actions | `UiButton`                                                                 |
| Forms   | `UiField`, `UiInput`, `UiSelect`, `UiCheckbox`, `UiRadioGroup`             |
| Display | `UiCard`, `UiBadge`, `UiAvatar`, `UiTabs`, `UiTable` (+ `UiTableTh` / `UiTableTd` / `UiTableTr`) |
| Overlay | `UiModal`, `UiDrawer`, `UiTooltip`, `UiCommandPalette`, `UiToastViewport`   |

Composables: `useFieldContext` / `provideField` (field association) and the toast queue (`useToast`, `addToast`, `dismissToast`, `clearToasts`, `pauseToast`, `resumeToast`).

## Localization

Strings the library owns — command palette keyboard hints, toast / dialog accessible labels, and the prop fallbacks for `placeholder`, `emptyText` and `ariaLabel` — ship with Chinese defaults and can be replaced per application:

```ts
import { setUiLabels, resetUiLabels, uiLabels } from '@showcase/ui-vue';

setUiLabels({ toastRegion: 'Notifications', commandHintClose: 'Close' });
```

`uiLabels` is reactive, so components that are already mounted follow a locale change on the next render; call `setUiLabels()` again whenever the app locale changes. Explicit props always win over the label store, and `resetUiLabels()` restores the defaults (useful in tests).

## Accessibility contract

Every component ships with an axe-based check in its spec (`src/test/a11y.ts`, serious/critical violations must be zero; `color-contrast` is skipped because happy-dom does not compute layout colors).

Behaviours worth knowing when wiring components:

- **Field association** — inside `UiField`, controls inherit `id`, `aria-describedby` (hint + error) and the invalid state. `UiSelect` additionally inherits `aria-labelledby` from the field label, because a `role="combobox"` trigger cannot take its name from its content.
- **Select label** — the trigger renders the selected label from the `options` prop rather than relying on Reka's `SelectValue`, which only resolves labels from mounted (i.e. open) items.
- **Tabs activation** — Reka activates a tab on `mousedown` (left button, no ctrl) and on Enter/Space, not on `click`.
- **Avatar fallback** — the fallback delay only applies while an image is loading; without `src` (or with `fallbackDelay: 0`) the initials render immediately.
- **Dialogs** — when no description is supplied the shell opts out of `aria-describedby` instead of pointing at a missing node.
- **Toast** — the queue is a module singleton with its own timers, so toasts survive route changes; hovering or focusing a toast pauses its timer, and `duration: 0` keeps it until dismissed.

## Commands

```bash
pnpm --filter @showcase/ui-vue typecheck        # vue-tsc --noEmit (src + specs + stories + .storybook)
pnpm --filter @showcase/ui-vue test             # vitest run (happy-dom)
pnpm --filter @showcase/ui-vue build            # declarations + ESM bundle + style.css
pnpm --filter @showcase/ui-vue storybook        # Storybook dev server on :6006
pnpm --filter @showcase/ui-vue build-storybook  # static Storybook in storybook-static/
```

## Build output

| File                | Purpose                                              |
| ------------------- | ---------------------------------------------------- |
| `dist/index.js`     | ESM bundle, `vue` and `reka-ui` kept external.      |
| `dist/style.css`    | All component styles (single file, no CSS code split). |
| `dist/index.d.ts`   | Public types, plus per-component `.d.ts` files.      |

## Deliberate deviations from Reka UI

- **Toast** — Reka v2 moved to a manager-based API; the library owns a small module-level queue instead, which keeps pause/resume/dismiss behaviour testable and framework-agnostic.
- **Command palette** — the dialog shell comes from Reka, but filtering, grouping, keyboard navigation and empty state are implemented in the component so they stay deterministic.

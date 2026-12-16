# @showcase/tokens

Design tokens authored in the [DTCG 2025.10](https://www.w3.org/community/design-tokens/) format and compiled with [Style Dictionary v5](https://styledictionary.com/) into CSS custom properties, a typed JS/TS surface, a JSON snapshot and a browsable documentation page.

The package is the single source of visual truth for the showcase monorepo: `packages/ui-vue` and all three apps consume these variables instead of hard-coded colors, spacing or motion values.

## Layers

| Layer        | File(s)                                     | Rule                                                                              |
| ------------ | ------------------------------------------- | --------------------------------------------------------------------------------- |
| Primitive    | `src/primitives.tokens.json`                | Raw palettes, type scale, spacing, radii, shadows, motion. No UI meaning.          |
| Semantic     | `src/semantic-light.tokens.json`, `src/semantic-dark.tokens.json` | Role-based aliases (`color.text.primary`, `color.bg.surface`, …) per theme. |
| Component    | `src/components.tokens.json`                | Per-component slots (`button.primary.bg`, `input.border`, …), resolved per theme. |

Rules that keep the system coherent:

- Components reference **semantic** or **component** tokens only — never primitives.
- Anything that differs between themes belongs in the semantic layer; the component layer is theme-agnostic and is resolved once per theme.
- Dimensions use the DTCG object form (`{ "value": 8, "unit": "px" }`).

## Commands

```bash
pnpm --filter @showcase/tokens build      # generate dist/*
pnpm --filter @showcase/tokens test       # node:test suite
pnpm --filter @showcase/tokens typecheck  # tsc --noEmit
TOKENS_VERBOSE=1 node build.mjs           # verbose Style Dictionary logging
```

## Output

`node build.mjs` runs two Style Dictionary instances (light and dark) over the same component layer and emits:

| File                | Purpose                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------- |
| `dist/tokens.css`   | `:root, [data-theme='dark']` defaults plus a `[data-theme='light']` override block.          |
| `dist/tokens.json`  | Flat snapshot of every resolved token, handy for diffing and design-tool sync.              |
| `dist/tokens.js`    | Pure ESM: `cssVar(name)`, `tokenNames`, `themes`. No TypeScript syntax.                     |
| `dist/tokens.d.ts`  | `TokenName` literal union plus the JS API types.                                            |
| `dist/tokens.html`  | Standalone documentation page listing every token in both themes.                            |

The default theme is **dark**; light is applied by setting `data-theme="light"` on any ancestor element.

```html
<link rel="stylesheet" href="@showcase/tokens/tokens.css" />
<div data-theme="light">…</div>
```

```ts
import { cssVar } from '@showcase/tokens';

const shadow = cssVar('shadow.lg'); // "var(--shadow-lg)"
```

## Tests

`test/tokens.test.mjs` guards the contract that downstream packages rely on: both themes resolve the same token set, names are kebab-cased CSS variables, the CSS contains a dark default plus a light override, and the emitted JS/TS surface stays in sync with the JSON.

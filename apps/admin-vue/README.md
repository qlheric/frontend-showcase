# @showcase/admin-vue — Enterprise Operations Console

Project A of the frontend showcase monorepo: a dense, dark-first operations console built with
**Vue 3.5**, **TypeScript**, **Pinia + Pinia Colada**, **vue-router**, **TanStack Table/Virtual**,
**ECharts**, **vue-i18n**, and **MSW**. Every visual token comes from `@showcase/tokens`; shared
primitives come from `@showcase/ui-vue`. No external network calls, fonts, images, or CDNs are used
at runtime.

## Quick start

All commands are run from the **monorepo root** (`frontend-showcase`), filtered to this app so the
shared lockfile and sibling packages stay untouched:

```bash
# dev server (http://localhost:5173)
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/admin-vue run dev

# type check (vue-tsc, includes *.spec.ts)
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/admin-vue run typecheck

# unit + accessibility tests (vitest, happy-dom)
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/admin-vue run test

# production build (vue-tsc + vite build → dist/)
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/admin-vue run build

# Playwright E2E (starts its own dev server on E2E_PORT, default 5173)
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/admin-vue exec playwright install chromium
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/admin-vue run test:e2e
```

## Feature map

| Area | What is implemented | Key files |
| --- | --- | --- |
| App shell | Collapsible sidebar (persisted), topbar with breadcrumbs, global search trigger, theme toggle (`data-theme`), language toggle, role switcher, user menu, mock-status chip, skip link, responsive down to tablet widths | `src/layouts/AdminLayout.vue`, `src/components/{UserMenu,RoleSwitcher}.vue`, `src/stores/ui.ts` |
| Dashboard | KPI cards with sparklines and deltas, ECharts trend + category donut, 7d/30d/90d/12m range switch, loading skeleton, error/empty states, refresh | `src/views/DashboardView.vue`, `src/features/dashboard/*`, `src/components/EChart.vue` |
| Orders | 100,000-row virtualized grid (TanStack Table v9 + Virtual): multi-sort, text/select column filters (debounced), column visibility menu, compact selection with O(1) select-all across the filtered set, sticky header, keyboard grid navigation, detail drawer with URL sync | `src/views/OrdersView.vue`, `src/features/orders/*`, `src/components/{OrderDrawer,SelectionCheckbox}.vue` |
| Approvals | Status tabs + search list, detail view driven by a JSON schema: conditional visibility, dependent options, validation rules, custom rules, completion summary, approve/reject/override with confirmation modal and audit trail | `src/views/{ApprovalsView,ApprovalDetailView}.vue`, `src/features/approvals/{schema,engine}.ts`, `SchemaForm.vue` |
| Button-level RBAC | One permission matrix shared by route guards, `PermissionButton`, navigation, command palette, and MSW handlers; role switcher (`admin` / `operator` / `auditor`); denied actions stay visible (disabled) with an explanatory tooltip | `src/permissions/index.ts`, `src/components/PermissionButton.vue`, `src/composables/useRoleSwitch.ts` |
| Command palette | ⌘K / Ctrl+K via `UiCommandPalette`: navigation, quick actions (theme, language, role, mock drawer, reset data), and recent items (approvals, orders, pages) | `src/components/CommandPaletteHost.vue`, `src/stores/recent.ts` |
| i18n | `zh-CN` / `en-US` with mirrored key structures, `Intl`-backed number/date/currency formatting, persisted locale, no hard-coded UI strings in views; the shared library's own strings follow the locale through `setUiLabels` | `src/i18n/{index,format,uiLabels}.ts`, `src/i18n/locales/*.ts` |
| Mock API | MSW 3 browser worker (`public/mockServiceWorker.js`) with deterministic seeded data; runtime switches for latency, periodic/always failures, and empty datasets; no request leaves the browser | `src/mocks/{runtime,handlers,browser}.ts`, `src/mocks/data/*.ts`, `src/main.ts` |
| State & routing | Pinia stores (`ui`, `session`, `mock`, `recent`) + `@pinia/colada` queries/mutations, lazy route components, permission guard, 403 and 404 pages | `src/stores/*`, `src/api/{client,endpoints,queries}.ts`, `src/router/index.ts` |
| Quality | Vitest unit tests (stores, composables, permissions, i18n, table logic, selection, keyboard, schema engine, SchemaForm, PermissionButton, command palette, router) plus axe-core accessibility assertions on key views; Playwright config + E2E specs | `src/**/*.spec.ts`, `src/test/*`, `playwright.config.ts`, `e2e/*.spec.ts` |

## Architecture

```
src/
  api/          typed fetch client (sends x-role header), endpoints, Pinia Colada queries/mutations
  components/   app-level components (PermissionButton, StateBlock, EChart, drawers, palette host, …)
  composables/  useRoleSwitch (role change + forbidden redirect)
  features/
    approvals/  JSON schema, validation/visibility/payload engine, SchemaForm.vue
    dashboard/  ECharts option builders + theme bridge
    orders/     columns + metadata, compact selection model, keyboard paging, table features
  i18n/         vue-i18n instance, datetime/number formats, zh-CN & en-US messages
  layouts/      AdminLayout (sidebar, topbar, breadcrumbs, command palette, drawers)
  lib/          platform helpers (shortcut label), tree-shaken ECharts imports
  mocks/        MSW worker/handlers + deterministic data generators (orders, approvals, dashboard)
  permissions/  roles, permissions, matrix, demo users
  router/       lazy routes, typed metadata, pure guard decision, router factory
  stores/       ui (theme/locale/sidebar/overlays), session (role), mock, recent
  test/         test plugins + axe-core helper
  views/        Dashboard, Orders, Approvals, ApprovalDetail, Settings, Forbidden, NotFound
```

Design decisions worth knowing:

- **TanStack Table v9** is configured with explicit feature imports (`src/features/orders/tableFeatures.ts`).
  Sorting, filtering, and visibility are controlled Vue refs; accessor columns expose their id via
  `accessorKey`, so `ORDER_COLUMN_DESCRIPTORS` derives ids from either `id` or `accessorKey`.
- **Selection model** (`src/features/orders/selection.ts`) stores either explicit ids (`include`) or
  "all rows minus exclusions" (`exclude`), so selecting all 100,000 filtered rows is O(1). Selection
  resets whenever filters change; bulk actions send `{ action, count, all: true }` in exclude mode or
  an explicit `ids` list otherwise.
- **Virtualized grid a11y**: `role="grid"` with `aria-rowcount`/`aria-colcount`, header cells with
  `aria-sort`, roving `aria-activedescendant`, and keyboard handling only while the grid surface owns
  focus (header inputs keep their own keys).
- **Schema engine** (`src/features/approvals/engine.ts`) is pure: `evaluateCondition`,
  `getVisibleFields`, `getVisibleSections`, `getDefaultValues`, `reconcileDependencies`, `validateForm`,
  `getCompletionStats`, `toPayload`. `SchemaForm.vue` is controlled (`v-model`) and re-validates live;
  errors only show for touched fields.
- **RBAC** is a single matrix. Route guards redirect to `forbidden` with the requested path and the
  missing permission. The mock API re-checks permissions from the `x-role` header and enforces the
  comment-length rule for rejections and overrides, so UI and server agree.
- **Theme & locale** are persisted under `showcase.admin.{theme,locale}` and applied before paint by an
  inline script in `index.html` to avoid a theme flash.

### Permission matrix

| Permission | admin | operator | auditor |
| --- | :-: | :-: | :-: |
| `dashboard.view` | ✓ | ✓ | ✓ |
| `orders.view` | ✓ | ✓ | ✓ |
| `orders.export` | ✓ | ✓ | — |
| `orders.refund` | ✓ | ✓ | — |
| `approvals.view` | ✓ | ✓ | ✓ |
| `approvals.approve` | ✓ | ✓ | — |
| `approvals.reject` | ✓ | — | — |
| `approvals.override` | ✓ | — | — |
| `settings.manage` | ✓ | — | — |

Demo users: admin `Alex Chen`, operator `Mia Zhou`, auditor `Noah Lin` (shown in the user menu; the
mock API records the actor from the role header).

### Mock API controls

Open **Mock API** from the sidebar chip or the command palette:

- **Latency**: 0 / 150 / 400 / 1200 ms (default 350 ms; a deterministic jitter is added for latencies ≥ 200 ms).
- **Failure simulation**: off / fail every 3rd request / fail every request with HTTP 503.
- **Empty datasets**: dashboard and approvals list return empty payloads so empty states can be reviewed.
- **Demo data reset**: restores approvals and audit trail to the deterministic seed (seed `APR-2026-0101`…`0120`).

Mock state persists under `showcase.admin.mock`. Orders are generated client-side once per session
(100,000 rows from a fixed seed) and memoised in the query cache; they are never fetched over the
network. The catch-all MSW handler returns 404 for unknown `/api/*` paths.

Note: `APR-2026-0113` is seeded as a pending request with an intentionally invalid form (missing budget
code) to demonstrate validation gating and the admin-only policy override.

## Accessibility

- Semantic landmarks (`aside`, `nav`, `main`, `header`), skip link, visible focus rings from tokens.
- `PermissionButton` renders a focusable gate with a `title` and tooltip explaining which role lacks
  which permission.
- Orders grid, schema form (labelled controls, `aria-invalid`, `aria-describedby`), and drawers/modals
  all expose ARIA state.
- `src/views/views.a11y.spec.ts` mounts Dashboard, Orders, Approvals, Approval Detail, Settings,
  Forbidden, and NotFound in happy-dom and asserts **no serious or critical axe-core violations**
  (`color-contrast` and `region` are disabled because happy-dom does not resolve CSS custom properties
  and views are mounted without the app shell).

## Testing

- **Unit / component** (`src/**/*.spec.ts`, Vitest + happy-dom): 13 files, 103 tests covering
  permissions, i18n parity/coverage/formatting, shared-label syncing, stores, order selection, keyboard
  navigation, table model, schema engine, `SchemaForm`, `PermissionButton`, `CommandPaletteHost`,
  router guards and `useRoleSwitch`, plus the axe specs above.
- **E2E** (`playwright.config.ts`, `e2e/*.spec.ts`): desktop (1440×900) and tablet (1024×768) Chromium
  projects covering the shell, 100k orders grid, and approval workflow + RBAC — 10 flows × 2 projects,
  all passing. The suite starts its own dev server on `E2E_PORT` (default 5173) and never reuses an
  already-listening process.

## Known limitations & notes

- **Bundle size**: the dashboard chunk (ECharts) is ~563 kB minified (191 kB gzip) and MSW's browser
  client ~414 kB; Vite emits a >500 kB chunk warning. ECharts is lazily loaded only on the dashboard
  route, and MSW is dynamically imported in `src/main.ts`.
- **Data is deterministic mock data**: names, amounts, and timestamps come from seeded generators in
  `src/mocks/data/`; there is no backend.
- **State is in-memory**: approvals decisions and resets live in the page's module graph; reloading
  the page restores the seed data.

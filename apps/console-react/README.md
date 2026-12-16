# @showcase/console-react — Pulse · 实时数据指挥舱

Project B of the frontend showcase monorepo: a **real-time data command center** built with React 19, a dedicated Web Worker event stream, ECharts cross-filtering, a timeline replay scrubber and a virtualized live event grid. Dark-first and driven entirely by the `@showcase/tokens` design tokens.

> Scenario: an edge-cluster observability console. A deterministic generator produces ~160 events/s across 6 services and 5 regions; the worker aggregates them into 500 ms frames, raises alerts on threshold edges, and the UI lets you cross-filter, replay history and drill into individual events.

## Features

| # | Capability | Where |
| - | ---------- | ----- |
| 1 | **Web Worker event stream** — worker generates + aggregates 160 evt/s into a ring buffer (600 frames = 5 min, 6 000 events, 160 alerts); main thread only receives one small packet per 500 ms frame | `src/worker/stream.worker.ts`, `src/worker/engine.ts`, `src/domain/generate.ts`, `src/domain/aggregate.ts` |
| 2 | **Timeline replay** — pause freezes the cursor while the stream keeps buffering in the background; scrub the SVG overview with mouse or keyboard (native range input); every panel shows the state at the chosen frame; "回到实时" resumes; alerts and dialog rows can pin the timeline | `src/domain/timeline.ts`, `src/components/TimelineScrubber.tsx`, `src/components/Console.tsx` |
| 3 | **Chart linkage** — three ECharts views cross-filter each other through one `{service, region}` selection: clicking a trend line / region bar / service health row toggles a dimension, the other views dim non-selected categories, and the KPI strip, scope bar counts, alert feed and event grid all update. Trend metric switch (吞吐 / 错误率 / P95) via Radix Tabs | `src/domain/linkage.ts`, `src/domain/selectors.ts`, `src/charts/options.ts`, `src/components/TrendChart.tsx`, `RegionChart.tsx`, `ServiceHealthChart.tsx`, `ScopeBar.tsx` |
| 4 | **4K / large-screen adaptation** — the root is a CSS container; container queries switch from 1 → 2 → 3 columns (narrow / medium / wide / wall) and, at ≥ 1900 px, override spacing + type tokens inside `.console__frame` so everything scales for a wall display. Density switch (舒适 / 紧凑) changes padding and row height | `src/styles/layout.css`, `src/components/TopBar.tsx`, `LiveTable.tsx` |
| 5 | **Motion** — `motion` drives KPI value transitions, alert feed enter/exit (`AnimatePresence`), scope-bar chip swap, `MotionConfig reducedMotion="user"`, and ECharts animation is disabled when `useReducedMotion()` reports reduce; CSS animations are disabled by a `prefers-reduced-motion` block | `src/App.tsx`, `KpiStrip.tsx`, `AlertFeed.tsx`, `ScopeBar.tsx`, `ChartPanel.tsx` |
| 6 | **Live table / detail panel** — `@tanstack/react-virtual` event grid with roving `aria-activedescendant`, Arrow/Home/End/PageUp/PageDown, Enter/Space to open a Radix Dialog drill-down with event details, mock-API runbook, related events, and "screen / pin" actions | `src/components/LiveTable.tsx`, `src/components/EventDialog.tsx`, `src/domain/navigation.ts` |
| 7 | **Mock API & data** — deterministic seeded generator (mulberry32 + FNV-1a); MSW 3 service worker answers `GET /api/bootstrap` and `GET /api/runbooks/:service`; the client falls back to the identical bundled payloads if the worker is unavailable. No runtime network, no CDN assets | `src/api/handlers.ts`, `src/api/browser.ts`, `src/api/client.ts`, `src/api/payload.ts`, `public/mockServiceWorker.js` |
| 8 | **Accessibility & theming** — dark-first tokens, light theme via `data-theme="light"` toggle on `<html>`, focus-visible rings, Radix Dialog/Tabs/Tooltip, `role="status" aria-live="polite"` announcer limited to mode changes and warning/critical alerts (per-frame updates never touch it), axe-core assertions in component tests | `src/hooks/useTheme.ts`, `src/components/Console.tsx`, `src/domain/alerts.ts`, `src/test/axe.ts` |
| 9 | **Quality** — 135 unit/component tests in 19 files (Vitest + Testing Library + user-event + jest-dom + axe-core); 8 Playwright E2E tests (7 desktop flows + 1 wall-layout check) running against the real app in Chromium | `src/**/*.spec.{ts,tsx}`, `playwright.config.ts`, `e2e/` |

## Architecture

```
src/
  domain/          pure, DOM-free core
    types.ts         Frame / StreamEvent / Alert / catalog contracts
    rng.ts           FNV-1a hashing + mulberry32 (deterministic by construction)
    catalog.ts       services, regions, thresholds, stream config, runbooks, seed alerts
    generate.ts      generateBucket(): pure seeded event generator with 12 s incident episodes
    aggregate.ts     aggregateBucket(): events → Frame with service / region / joint cells
    alerts.ts        deriveAlerts(): rising-edge rules + info recovery alerts
    ring.ts          RingBuffer + immutable bounded append
    timeline.ts      timelineReducer + resolveCursor (live vs pinned, clamping)
    linkage.ts       linkageReducer + sliceFrame (cross-filter over joint cells)
    selectors.ts     KPI model, trend model, region/service bars, table/feed/related selectors
    format.ts        number / time / latency formatting
    navigation.ts    keyboard navigation for the grid
  worker/
    protocol.ts      message types (init → ready / frame / error)
    engine.ts        createStreamEngine(): generator + aggregation + rings, no Worker deps
    stream.worker.ts Dedicated Worker entry (tick every frameMs)
    client.ts        main-thread wrapper (spawn, subscribe, terminate)
    state.ts         applyFramePacket / materialiseSeedAlerts (bounded main-thread rings)
  api/               payload builders, MSW handlers, browser bootstrap, fetch client + fallback
  charts/            token palette reader, pure ECharts option builders, sparkline geometry
  hooks/             useEventStream, useTheme
  components/        Console + panels + Radix-based primitives
  styles/            base.css, layout.css (container queries), components.css
  test/              setup, axe helper, factories
e2e/                 Playwright specs (console flows + wall layout)
public/              mockServiceWorker.js (copied from msw 3.0.11)
```

### Data flow

1. **Bootstrap** — `main.tsx` starts the MSW worker (`startMockApi`) then renders. `fetchBootstrap()` loads `config`, `services`, `regions`, `thresholds` and seeded historical alerts (fallback: the same payload from `api/payload.ts`).
2. **Worker** — `useEventStream` creates the stream client and posts `init`. The worker runs `createStreamEngine` and posts `{frame, events, alerts}` every 500 ms. Generation and aggregation never touch the main thread.
3. **Main-thread rings** — `applyFramePacket` appends to bounded arrays (frames / events / alerts). Nothing else is stored in React state.
4. **Pure derivation** — `resolveCursor(frames, timeline)` picks the frame to display (live head or pinned seq). `sliceFrame(frame, selection)` slices the joint service × region cells; KPI, trend, bars, table, feed and counts are all pure functions of `(rings, cursor, selection, metric)`.
5. **Rendering** — ECharts option builders are pure functions of `(view model, palette, selection)`; the palette is sampled from computed CSS variables and re-sampled when `data-theme` changes.

### Cross-filter semantics

- `selection = {service, region}`; dimensions combine with AND.
- A chart that owns a dimension keeps all of its categories visible and dims the non-selected ones, so switching is one click.
- Trend chart and service-health chart are filtered by `region` (they own `service`); region bars are filtered by `service` (they own `region`).
- Global alerts (`service === null`) always survive a service filter; alert feed and event grid additionally respect the replay cursor.
- Latency percentiles inside `sliceFrame` are count-weighted estimates of the cell summaries (counts and error rates are exact).

### Determinism

`generateBucket({seed, seq, from, to, origin})` is a pure function: incidents are scheduled per 12 s episode slot derived from `origin`, bucket 0 is always calm and bucket 1 always contains an incident (so the first alert appears within ~25 s of starting, including in E2E). Same seed + same bucket ⇒ identical events.

## Commands

Run from the repo root (never workspace-wide `pnpm -r`):

```powershell
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/console-react run dev        # Vite dev server on http://localhost:5174
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/console-react run typecheck  # tsc --noEmit (TypeScript 7)
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/console-react run test       # vitest run (happy-dom)
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/console-react run build      # tsc --noEmit && vite build
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/console-react run preview    # vite preview on http://localhost:4174
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/console-react run test:e2e   # Playwright + Chromium against the real app
```

E2E notes: `playwright.config.ts` starts its own dev server (`webServer`: `pnpm exec vite --port <E2E_PORT> --strictPort`) and defines two projects — `chromium-desktop` (1440×900, runs `e2e/console.spec.ts`, 7 flows) and `chromium-wall` (2560×1440, runs `e2e/wall.spec.ts`, 1 layout check). The server listens on `E2E_PORT` (default 5274) and `reuseExistingServer: false`, so an unrelated process on another port (e.g. 5174) can never be silently reused. Browsers are installed locally; if a download is ever needed use `pnpm --filter @showcase/console-react exec playwright install chromium` with `PLAYWRIGHT_DOWNLOAD_HOST=https://npmmirror.com/mirrors/playwright`.

## Keyboard & accessibility map

| Surface | Keys / ARIA |
| ------- | ----------- |
| Event grid (`role="grid"`) | `↑` `↓` `Home` `End` `PageUp` `PageDown` move `aria-activedescendant`; `Enter` / `Space` opens the drill-down; rows are `aria-selected` |
| Timeline slider | native `<input type="range">` overlaid on the overview: arrows / Home / End / PageUp / PageDown scrub frames; `aria-valuetext` reads "实时/回放 HH:mm:ss.SSS" |
| Scope bar | plain toggle buttons with `aria-pressed` — full keyboard equivalent of chart clicks |
| Charts | canvas hosts expose a descriptive `role="img" aria-label`; keyboard users filter through the scope bar |
| Dialog | Radix Dialog: focus trap, Escape closes, focus returns to the grid; Radix Tabs + Tooltip primitives |
| Live region | `role="status" aria-live="polite"`: only pause/resume changes and warning/critical alerts are announced (never per-frame updates) |
| Escape | clears the cross-filter when no dialog is open |

## Theming & tokens

- `@showcase/tokens/tokens.css` is imported once in `main.tsx`; dark is the default, `useTheme` toggles `data-theme` on `<html>`.
- All component CSS references token variables (`--color-*`, `--space-*`, `--radius-*`, `--motion-*`, `--z-*`, component tokens). ECharts reads the resolved token values from computed styles (`src/charts/palette.ts`).
- The wall layout (container ≥ 1900 px) overrides spacing and font-size tokens inside `.console__frame`, scaling every token-driven component at once.

## Known limitations

- No real backend: the HTTP surface is MSW only, and the client silently falls back to bundled payloads when the service worker is missing (e.g. some static hosts).
- Raw event detail buffer holds the latest 6 000 events (~37 s at 160 evt/s); scrubbing further back shows frame aggregates and alert history, and the event grid explains the gap.
- Filtered P50/P99 latency figures are derived from the weighted P95 estimate; only unfiltered frames carry exact percentiles.
- `<html lang="zh-CN">` with Chinese UI copy; number formatting is intentionally locale-light.

## Missing dependencies / changes needed outside this directory

None. All functionality uses the packages already installed in `apps/console-react/package.json`; `public/mockServiceWorker.js` was copied from the installed `msw@3.0.11` package. No files outside `apps/console-react` were modified; no dependencies were added or removed.

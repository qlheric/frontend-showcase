# @showcase/agent-nuxt — Forge · Agent 工作台

Project C of the frontend showcase monorepo: an **AI agent workbench** built with **Nuxt 4 SSR** — a server-rendered, SEO-ready landing page, a Nitro BFF that streams chat over **SSE** with a deterministic, seeded **Mock LLM** (zero keys, zero external requests), expandable tool-call visualization, sanitized Markdown with Shiki highlighting, and a runnable workflow canvas built on **`@xyflow/vue`**. Dark-first and driven entirely by `@showcase/tokens` / `@showcase/ui-vue`.

> Scenario: a delivery-ready agent console. Ask Forge to design a ticket-triage workflow; the BFF emits `run_start → tool_start/tool_end → token… → done` as `text/event-stream`, the UI renders each tool call and the streamed Markdown, and the workflow page lets you add, connect and run a six-kind node graph with a confidence-based condition branch.

## Features

| # | Capability | Where |
| - | ---------- | ----- |
| 1 | **SSR landing page + SEO** — hero, live-looking run preview, 6 feature cards, run lifecycle, provider-switch table, FAQ `<details>`, CTA; `useSeoMeta` (OG/Twitter/canonical), `nuxt-schema-org` (`WebPage`+`FAQPage`, 3 `Question`s, `Organization`, `WebSite`), `@nuxtjs/sitemap` (3 URLs), `@nuxtjs/robots` (allows `/`, disallows `/api/`, links sitemap) | `app/pages/index.vue`, `nuxt.config.ts`, `public/favicon.svg`, `public/og.svg` |
| 2 | **Nitro BFF SSE chat** — `POST /api/chat/stream` validates/sanitizes turns (max 16 turns × 6000 chars, last must be user else 400), writes `text/event-stream` frames as `event:`/`data:` with flush + abort detection; `GET /api/chat/config` returns a secret-free provider description | `server/api/chat/stream.post.ts`, `server/api/chat/config.get.ts`, `server/utils/sse-frame.ts`, `server/utils/mock-llm.ts` |
| 3 | **Deterministic seeded Mock LLM** — FNV-1a seed + mulberry32; detects intent (workflow / code / research / general); emits `run_start`, paired `tool_start`/`tool_end`, seeded token chunks (headings, TypeScript/JSON code fences, tables, blockquotes) and `done` with usage/duration; same request ⇒ byte-identical stream; `NUXT_MOCK_SPEED` scales latency (0 = instant) | `server/utils/mock-llm.ts`, `shared/chat.ts` |
| 4 | **Real-provider switch** — `NUXT_LLM_PROVIDER=openai-compatible` forwards the same SSE contract to an OpenAI-compatible `/chat/completions` stream via plain `fetch` (`NUXT_LLM_API_BASE`, `NUXT_LLM_MODEL`, `NUXT_LLM_API_KEY`); missing config emits an `error` event; no key is shipped | `server/utils/openai-compatible.ts`, `server/api/chat/stream.post.ts` |
| 5 | **Streaming chat workbench** — multi-conversation sidebar (localStorage `forge.chat.v1`), suggestions, streaming caret, tool-call cards, run timeline, token/duration/seed metadata, stop, regenerate (attempt+1, seed+attempt), error/stopped states, toast on delete; SSE frames parsed by a spec-shaped incremental parser tolerant of arbitrary chunk splits, CRLF, comments and multi-line data | `app/pages/chat.vue`, `app/stores/chat.ts`, `app/lib/sse.ts`, `app/lib/chat-events.ts`, `app/components/Chat*.vue`, `ToolCallCard.vue`, `RunTimeline.vue` |
| 6 | **Tool-call visualization** — each call expands (`aria-expanded`/`aria-controls`) to show formatted arguments, result or pending state, duration and status badge; auto-expands on error; running calls are flagged as interrupted on stop or after a reload | `app/components/ToolCallCard.vue`, `app/stores/chat.ts` |
| 7 | **Sanitized Markdown + Shiki** — markdown-it with `html: false` → DOMPurify (forbids forms/embeds, adds `target="_blank"` + `rel="noopener noreferrer nofollow"`) → fine-grained Shiki (`shiki/core`, JS regex engine, no WASM fetch) with dual `github-light`/`github-dark` themes via CSS variables → DOMPurify again → `v-html`. Streaming uses a fast sync render with a debounced highlight upgrade | `app/lib/markdown.ts`, `app/lib/shiki.ts`, `app/components/MarkdownContent.vue` |
| 8 | **Workflow canvas (`@xyflow/vue`)** — 6 node kinds (`trigger/retrieve/llm/tool/condition/output`), custom node with condition `true`/`false` handles, palette add, drag/connect/delete, cycle/duplicate/direction/condition-handle validation, node inspector, issue list, mini-map/controls, reset; loaded client-only to keep SSR stable | `app/pages/workflows.vue`, `app/components/WorkflowCanvas.vue`, `WorkflowNode.vue`, `WorkflowInspector.vue`, `app/lib/workflow.ts` |
| 9 | **Deterministic run simulation** — topological sort (Kahn, stable ordering, cycle ⇒ error), condition threshold vs deterministic LLM confidence (0.60–0.99), unreachable branches marked skipped, per-step status/duration/output in the inspector; default graph routes the passing branch (0.88 ≥ 0.80) and skips `记录复核工单 → 输出复核结果`; threshold 0.95 routes the review branch | `app/lib/workflow.ts`, `app/pages/workflows.vue` |
| 10 | **Design tokens, dark-first theming, a11y** — `@showcase/tokens` + `@showcase/ui-vue` only; dark default, light via `data-theme="light"` on `<html>` persisted in `forge.theme`, inline head script prevents flash; skip link, landmarks, labelled controls, `aria-live`/`role="alert"`, focus-visible rings, reduced-motion CSS; axe-core assertions in tests | `app/stores/theme.ts`, `app/components/ThemeToggle.vue`, `app/layouts/default.vue`, `app/assets/css/app.css`, `app/assets/css/flow.css` |
| 11 | **Quality** — 116 tests in 12 files (Vitest + `@vue/test-utils` + happy-dom + axe-core), `nuxt typecheck` clean, production build verified, SSR/SSE verified against the built Nitro server; **11 Playwright E2E tests pass** against the production build (`playwright.config.ts` always boots its own server) | `test/**/*.spec.ts`, `vitest.config.ts`, `playwright.config.ts`, `e2e/*.spec.ts` |

## Architecture

```
apps/agent-nuxt/
  nuxt.config.ts         modules (pinia, sitemap, robots, schema-org), css, site/SEO, runtimeConfig, head theme script
  shared/chat.ts         shared domain types + constants (chat events, tool labels, storage keys)
  server/
    api/chat/
      stream.post.ts     POST /api/chat/stream — validation, SSE headers, mock plan writer, provider switch
      config.get.ts      GET  /api/chat/config — safe provider/model metadata
    utils/
      mock-llm.ts        FNV-1a, mulberry32, scenario detection, answer builders, createMockPlan(), answerFromPlan()
      sse-frame.ts       formatSseEvent(name, data)
      openai-compatible.ts  async generator over an OpenAI-compatible /chat/completions stream
  app/
    pages/               index.vue (SSR landing), chat.vue (workbench), workflows.vue (canvas + inspector)
    layouts/default.vue  header nav, mock status, theme toggle, footer (hidden on workbench routes), toasts
    components/          ChatSidebar, ChatMessage, ChatComposer, ToolCallCard, RunTimeline, MarkdownContent,
                         WorkflowCanvas, WorkflowNode, WorkflowInspector, LandingPreview, ThemeToggle, AppIcon, AppTextarea
    stores/              chat.ts (conversations + SSE state machine), theme.ts
    lib/                 sse.ts, chat-events.ts, markdown.ts, shiki.ts, workflow.ts, format.ts, id.ts, html.ts, icons.ts
    assets/css/          app.css (base + markdown + shiki dual-theme), flow.css (Vue Flow token overrides)
  public/                favicon.svg, og.svg
  test/                  setup.ts (happy-dom shims), helpers/, pure-logic + store + component + a11y specs
  e2e/                   landing, theme, chat, workflows specs (11 tests, executed)
  playwright.config.ts   production Nitro build on 127.0.0.1:4173 with NUXT_MOCK_SPEED=0, reuseExistingServer: false
```

### SSE protocol

Request: `POST /api/chat/stream` with `{ conversationId, messages: { role: 'user' | 'assistant', content }[], seed? }`.

| Event | Data | Client effect |
| ----- | ---- | ------------- |
| `run_start` | `{ runId, conversationId, provider, model, seed }` | records model + effective seed |
| `tool_start` | `{ id, name, arguments }` | appends a running tool card |
| `tool_end` | `{ id, status: 'success' \| 'error', result, durationMs }` | settles the card |
| `token` | `{ delta }` | appends to the assistant Markdown (sync render; debounced Shiki) |
| `done` | `{ finishReason: 'stop' \| 'aborted', usage, durationMs }` | marks the reply complete, shows usage/seed/duration |
| `error` | `{ message }` | marks the reply failed and sets `runError` |

`app/lib/sse.ts` is a small spec-shaped parser (incremental chunks, CRLF, comments, multi-line `data`, `id`/`retry`, flush on EOF). `app/lib/chat-events.ts` validates every payload shape and ignores unknown/malformed events. If the stream closes without `done`, the store settles the reply as `done`; abort marks it `stopped` and failed running tools.

### Markdown pipeline

```
markdown-it (html: false, linkify) → placeholder for fenced code
  → DOMPurify (USE_PROFILES.html, ADD_ATTR target, FORBID_TAGS: style/form/input/textarea/select/option/button/iframe/object/embed/link/meta)
  → Shiki (lazy: shiki/core + JS regex engine + 11 languages, github-light/github-dark dual theme)
  → DOMPurify again → v-html
```

Server-side (no `window`), the helpers return `''` so unsanitized HTML is never rendered during SSR. Without a DOM or when Shiki fails, fenced code falls back to escaped plain `<pre>`.

### Workflow semantics

- `topologicalOrder` (Kahn) is deterministic by node declaration order and returns `null` on cycles/self-loops.
- `planWorkflowRun` executes nodes in topological order; a node runs only if the trigger starts it or an executed upstream edge is active. Edges leaving a `condition` are active only on their handle (`true` = pass, `false` = review).
- LLM confidence is `0.60 + (hash("id|label") % 40) / 100`; the default `生成回复` node yields `0.88`, so the default `0.80` threshold takes the passing branch. Changing the threshold to `0.95` routes the review branch (`send_webhook` tool, JSON output).
- `getWorkflowIssues` surfaces blocking errors (`empty-graph`, `no-trigger`, `cycle`) and warnings (`no-output`, dangling nodes, edges to deleted nodes). The run button is disabled while blocking errors exist.

## Commands

Run from the repo root (never workspace-wide `pnpm -r`):

```powershell
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/agent-nuxt run dev        # Nuxt dev server (default http://localhost:3000)
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/agent-nuxt run typecheck  # nuxt typecheck (vue-tsc, TS ~6.0.3)
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/agent-nuxt run test       # vitest run (happy-dom)
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/agent-nuxt run build      # nuxt build → .output/server/index.mjs
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/agent-nuxt run preview    # serve the build locally
pnpm -C "G:\MIniMax code-work\frontend-showcase" --filter @showcase/agent-nuxt run test:e2e   # Playwright E2E against .output build (build first)
```

E2E notes: `playwright.config.ts` starts the **production build** (`node .output/server/index.mjs`) on `127.0.0.1:4173` with `NUXT_MOCK_SPEED=0` and supports `E2E_PORT`. Run `build` first. Playwright Chromium is installed in this workspace and the 11 specs pass (`11 passed` in ~8 s). `reuseExistingServer` is `false`: the suite always boots its own server from the current `.output` build and fails fast if the port is already occupied instead of testing a stale/foreign server.

### Provider switch (runtime env)

| Variable | Default | Notes |
| -------- | ------- | ----- |
| `NUXT_LLM_PROVIDER` | `mock` | `mock` never touches the network; `openai-compatible` forwards to a real provider |
| `NUXT_LLM_API_BASE` | empty | OpenAI-compatible base URL (e.g. `https://…/v1`) |
| `NUXT_LLM_MODEL` | empty | Required in `openai-compatible` mode |
| `NUXT_LLM_API_KEY` | empty | Injected by the deployment environment only; never shipped |
| `NUXT_MOCK_SPEED` | `1` | Multiplier on simulated delays; `0` = instant (used by E2E) |

`NUXT_LLM_API_KEY` is server-only (`runtimeConfig`, not `public`); `GET /api/chat/config` exposes only provider/model/flags. In `openai-compatible` mode tool-call events are not synthesized (`tools: false`).

## Testing & verification

- **Unit / component / a11y (Vitest 5, happy-dom)** — 12 files, 116 tests:
  - `test/sse.spec.ts` — incremental parser, CRLF, comments, flush, abort error.
  - `test/chat-events.spec.ts` — event payload shape validation.
  - `test/mock-llm.spec.ts` — hashing, RNG, chunking (surrogate-safe), scenario routing, tool pairing, determinism, seed derivation, token reassembly, SSE frame format.
  - `test/workflow.spec.ts` — node factory, default graph, topological order, cycle detection, validation issues, both run branches, determinism, clone/normalize.
  - `test/markdown.spec.ts` — sanitization (script/event handlers/`javascript:`/form controls), raw-HTML escaping, safe links, fence escaping, injected highlighter, Shiki dual-theme highlight.
  - `test/chat-store.spec.ts` — SSE state machine via stubbed `fetch` (tools, usage, regenerate, stop/interrupt, HTTP/SSE/network errors, missing `done`, history trimming, concurrency, hydration sanitization, conversation CRUD) plus a `watch`-based regression test that streamed mutations happen on the **reactive proxies** (send and regenerate emit `streaming → done` to observers).
  - `test/theme.spec.ts` + `test/a11y.spec.ts` — dark/light persistence; axe-core scans of ToolCallCard, ChatComposer (idle/streaming), ChatSidebar, RunTimeline, ChatMessage (markdown + table), WorkflowInspector (condition + llm), LandingPreview, ThemeToggle.
  - `test/components/*.spec.ts` — ToolCallCard, MarkdownContent, ChatComposer, WorkflowInspector interactions.
- **Typecheck** — `nuxt typecheck` exits 0 (only the intentional `@nuxt/robots` warning about disallowing `/api/**`).
- **Build** — `nuxt build` succeeds (Nuxt 4.7.1 / Nitro 2.14.0 / Vite 8.4.4 / Vue 3.5.47; client 1.82 MB, 455.71 kB gzip).
- **SSR / API verification against the built server**:
  - `/` → 200; SSR HTML contains hero copy, FAQ, `rel="canonical"`, `og:title`, `og:image`, `twitter:card`, description, and a JSON-LD `@graph` with `WebPage`+`FAQPage`, 3 `Question`/`Answer` pairs, `Organization`, `WebSite`.
  - `/chat` → 200 SSR shell with empty state, composer and `forge-mock-1` provider meta; `/workflows` → 200 SSR shell with inspector and client-only canvas fallback.
  - `/sitemap.xml` → 3 URLs under `https://forge-agent.showcase.example` (`/`, `/chat`, `/workflows`); `/robots.txt` → `Allow: /`, `Disallow: /api/`, sitemap link.
  - `GET /api/chat/config` → `{"provider":"mock","model":"forge-mock-1","deterministic":true,"streaming":"sse","tools":true}`.
  - `POST /api/chat/stream` → 200 `text/event-stream; charset=utf-8`, `Cache-Control: no-transform, no-cache`, `X-Accel-Buffering: no`; contains `run_start/tool_start/tool_end/token/done`; repeated request is byte-identical; empty messages or assistant-last → 400.
  - `/favicon.svg` and `/og.svg` → 200 `image/svg+xml`.
- **E2E** — `pnpm --filter @showcase/agent-nuxt run test:e2e` (after `build`): **11 passed** in ~7.6 s on Chromium. Covers SSR HTML/SEO/JSON-LD/sitemap/robots/config, landing navigation, theme persistence, chat streaming + tool cards + `pre.shiki` + regenerate + reload persistence + conversation switching + raw SSE contract, and workflow default run / threshold-0.95 review branch / palette add + reset.

### Chat store reactivity

The store mutates messages **through the reactive proxies** stored in `conversations` (see `createConversation()` returning `conversations.value[0]` and `pushMessage()` returning the last element of `conversation.messages`). Mutating the raw draft object created by `createAssistantMessage()` would bypass Vue reactivity: direct template reads (`content`, `usage`, `toolCalls`) would appear on the next unrelated render, but cached computeds in `ChatMessage.vue` (`statusLabel`, `isStreaming`, `canRegenerate`, `durationText`) would stay stale forever and `MarkdownContent` would never receive the settled `streaming: false` transition. A `watch`-based unit test in `test/chat-store.spec.ts` guards this for both `sendMessage` and `regenerate`.

### Test-environment shims (`test/setup.ts`)

happy-dom 21 has two deviations from browser DOM behaviour that would otherwise make DOMPurify tests pass for the wrong reason:

1. `Node.prototype.nodeName` is an empty-string fallback (subclasses override it). DOMPurify calls the getter captured from `Node.prototype`, so every tag name looked empty and sanitization was silently skipped. The setup shim delegates by `nodeType` like browsers do.
2. `NodeIterator` ignores the DOM spec's pre-removing steps: after the current node is removed, `nextNode()` returns `null`, so DOMPurify stopped walking after removing the first `<script>`. The shim walks a snapshot of the subtree; DOMPurify skips nodes that are no longer attached, matching browser output.

Neither shim touches app code; both only activate when their probe detects the broken happy-dom behaviour.

## Keyboard & accessibility map

| Surface | Keys / ARIA |
| ------- | ----------- |
| Composer | `Enter` sends, `Shift+Enter` inserts a newline, IME composition (`isComposing`) never submits; labelled textarea + hint via `aria-describedby`; stop button replaces send while streaming |
| Tool cards | Native button toggles with `aria-expanded` / `aria-controls`; error state auto-expands; status badge has text (not colour-only) |
| Thread | `role="log" aria-live="polite"`, assistant article `aria-busy` while streaming, message status badges, `role="alert"` on failure, regenerate button on the latest reply |
| Workflow canvas | Palette buttons with `aria-label="添加…节点"`, inspector form fields labelled via `UiField`, trace `aria-live="polite"`, run error `role="alert"`; `Delete`/`Backspace` removes the selected node (ignored while typing in inputs) |
| Theme toggle | `aria-label` describes the target theme, `aria-pressed` reflects light mode |
| Global | Skip link to `#main-content`, labelled landmarks/nav, visible focus rings, `prefers-reduced-motion` disables animations |

## Known limitations

- **E2E runs Chromium only** — one desktop project (`chromium-desktop`, 1440×900); no Firefox/WebKit projects and no mobile viewport coverage. Canvas interactions (node click, reka-ui threshold select, palette add, reset) and chat flows (streaming, regenerate, reload persistence) are all covered and passing.
- **E2E requires port 4173 to be free** — `reuseExistingServer: false` deliberately fails fast when another process occupies the port; set `E2E_PORT` to use a different port.
- **`openai-compatible` provider path is untested against a real endpoint** (no key/endpoint in this workspace); it emits no tool events and maps upstream errors to an `error` event.
- **Markdown is client-rendered** — conversation history lives in `localStorage`, so message bodies are never part of SSR HTML; SSR only renders the chat shell.
- **Mock answers are canned per scenario** — intent is keyword-based (workflow/code/research/general); tool calls are simulated, not executed.
- **Shiki highlights 11 bundled languages** (typescript, javascript, json, bash, vue, html, css, python, markdown, yaml, sql) plus common aliases; unknown languages fall back to escaped plain blocks. The JS regex engine avoids WASM/network fetches.
- **Workflow graphs are in-memory only** — reset on reload; the run is a deterministic simulation (no persistence, no real execution).
- **Workflow canvas is client-only** — SSR shows a loading fallback and the inspector starts unselected.
- **No SSE resume** — the client does not send `Last-Event-ID`; a dropped connection surfaces as an error and the user can regenerate.
- **`@nuxt/robots` warning** — disallowing `/api/**` is intentional (BFF endpoints are not pages) and produces a build/typecheck warning from the module.
- `<html lang="zh-CN">` with Chinese UI copy throughout.

## Missing dependencies / changes needed outside this directory

None. All functionality uses packages already declared in `apps/agent-nuxt/package.json` (`nuxt`, `@nuxtjs/sitemap`, `@nuxtjs/robots`, `nuxt-schema-org`, `@pinia/nuxt`, `pinia`, `@xyflow/vue`, `markdown-it`, `dompurify`, `shiki`, `@showcase/tokens`, `@showcase/ui-vue`; dev: `vitest`, `@vue/test-utils`, `happy-dom`, `axe-core`, `@playwright/test`). No dependencies were added or removed, and no files outside `apps/agent-nuxt` were modified.

# WorkNest

**One workspace. Every idea. Better teamwork.**

WorkNest is a frontend-only collaborative workspace for students, developers, freelancers and small
distributed teams. It puts projects, Kanban and list planning, rich documents, an interactive
whiteboard, mind maps, a calendar, comments, notifications and personal focus tools into one app.

It is built like real software: one normalized domain model powers every view, edits persist to
IndexedDB, and same-origin browser tabs sync through `BroadcastChannel`. There is no backend, no
account system and no cloud sync; the data lives in your browser.

> **Repository:** https://github.com/Aliahasan399/Frontend-Project-WorkNest
> **Live demo:** https://aliahasan399.github.io/Frontend-Project-WorkNest/ (deployed from `main` via GitHub Actions, verified live)
> **Release:** [v1.0.0](https://github.com/Aliahasan399/Frontend-Project-WorkNest/releases/tag/v1.0.0) on commit `91ae1d1`
> **Collaboration scope:** WorkNest syncs same-browser tabs over `BroadcastChannel`. There is no remote or multi-device collaboration, and demo profiles are not real authentication.
>
> **Docs:** [Production verification](docs/phase-5/PRODUCTION_VERIFICATION.md) · [Phase 5 report](docs/phase-5/REPORT.md) · [Deployment guide](docs/DEPLOYMENT.md) · [Demo script (2-3 min)](docs/DEMO_SCRIPT.md) · [Learning track](docs/LEARNING_TRACK.md) · [Interview prep](docs/INTERVIEW_PREPARATION.md) · [Phase 3 report](docs/phase-3/REPORT.md)

![WorkNest dashboard](docs/screenshots/dashboard.png)

## The problem

Daily work gets scattered across a task app, a notes app, a whiteboard, a calendar and a timer.
Context disappears at every boundary, and people end up spending more time reporting work than
doing it. WorkNest is an attempt at a calmer alternative: one workspace where a task you move on a
Kanban board immediately updates the dashboard, the calendar, project progress and your My Day list,
because they all read the same data.

### Who it is for

- University students coordinating group assignments and research.
- Software developers planning sprints and tracking defects.
- Remote or hybrid teams that want projects, notes and visual thinking together.
- Designers brainstorming ideas and mapping user journeys.
- Freelancers organising clients, deliverables and deadlines.
- Individuals managing personal projects, habits and focused work.

## What is included

| Area | Implemented behaviour |
| --- | --- |
| Demo entry & onboarding | Profile selection (Alex, Sarah, Daniel, Guest), guided four-step tour, choose sample workspaces, create a sample workspace or join Development Team, reset demo data. |
| Dashboard | Live greeting, daily overview from real tasks, My Day with quick natural-language add, project pulse cards, upcoming schedule, completion chart, status mix, recent activity and documents needing attention. |
| Workspaces | Development Team, University Project and Personal Workspace with isolated projects, tasks, docs, boards, maps, events and activity. Create blank or template workspaces, edit details, manage members and roles, delete with confirmation. |
| Projects | Create blank projects or from 10 templates. Overview, Board, List, Calendar, Documents, Whiteboards, Mind maps, Activity and Settings tabs. Progress is calculated from completed tasks. |
| Kanban & tasks | Five columns, drag-and-drop across columns and ordering with a keyboard sensor, an accessible "Move to" menu, filters, search, sort, task creation modal, list grouping, and a task detail panel with inline title/description, status, priority, due date, assignees, labels, subtasks, local file references, comments, mentions, history, duplicate, delete with Undo and My Day pinning. |
| Rich documents | Tiptap editor with headings, bold/italic/underline/strike/code, lists, checklists, quotes, code blocks, tables, safe links, horizontal rules, a slash-command menu, toolbar, debounced title (500 ms) and body (650 ms) autosave plus a synchronous exit journal that survives immediate reloads, export of the latest draft even while autosave is pending, word/character/read time, folders, favourites, templates, comments with mentions and resolution, Markdown/JSON export and undoable delete. |
| Whiteboard | Zoom and pan (buttons, Ctrl/⌘ + wheel, Space + drag), select/multi-select/marquee, sticky notes, text, rectangle, circle, arrow, connector, line, pen and eraser. Move with 8px snapping, resize, rotate, recolour, layer order, alignment, duplicate, copy/paste, delete, undo/redo, fit/reset zoom, JSON import, SVG/PNG/JSON export. Real same-browser tab cursors and selections plus clearly labelled simulated preview cursors. |
| Mind maps | React Flow canvas with templates, add child ideas, edit text/description, colour, drag reposition, connect handles or reparent with a cycle-safe selector, collapse/expand branches, delete with child reparenting, reset layout, PNG/JSON export. |
| Comments & notifications | Task and document threads with replies, editing/deleting own comments, `@mention` detection, resolve/reopen. A central notification drawer with unread counts, filters, mark read/all read, clear, a quick preference link and local deadline reminders. Per-profile notification preferences filter new assignments, mentions, comments and deadline alerts for that profile. |
| Personal productivity | My Day planner with drag reordering and suggestions, Quick Capture modal for tasks/ideas/notes/reminders, a transparent rule-based natural-language parser, a Pomodoro focus timer with custom durations, linked tasks and persistent history, and a habit and weekly-goal tracker with streaks and 5-week history. |
| Calendar | Month, week, day and agenda views combining custom events, task deadlines, project deadlines and completed focus sessions. Add/edit/delete events, filters by project/type, undoable delete. |
| Search | `Ctrl/⌘ + K` command palette powered by Fuse.js across projects, tasks, documents, whiteboards, mind maps and actions, with keyboard navigation, grouped results and match highlighting. |
| Templates | 10 workspace/project templates with previews and two creation paths: add as a project in the current workspace or create a dedicated workspace. Templates generate real tasks, docs, boards, maps and events. |
| Data & settings | Profile, availability, preferred workspace, light/dark/system theme, accent colour, compact density, focus defaults, week start, date format, notification preferences, workspace editing, validated workspace export/import, recovery and conflict copy download/delete, reset and clear local data. |
| Portfolio extras | Technical overview page, error boundary, base-path-aware PWA manifest, production offline app-shell service worker (root and scoped GitHub Pages variants), a GitHub Actions workflow that deploys GitHub Pages, SPA rewrite configs for Vercel/Netlify, a CI workflow, unit/component/E2E tests and this README. |

## Technology stack

Only packages the app actually uses are installed.

- **Core:** React 19, TypeScript (strict), Vite 8, React Router 7
- **UI & accessibility:** Tailwind CSS v4, Radix UI primitives wrapped in shadcn-style components, Lucide icons, Sonner toasts, Manrope and Fraunces variable fonts bundled via Fontsource with `font-display: optional` to avoid late-swap layout shifts, CSS transitions that respect `prefers-reduced-motion`
- **State:** Zustand with Immer slices
- **Persistence:** IndexedDB through Dexie, validated with Zod
- **Collaboration:** a `BroadcastChannel` local provider with presence (a remote provider contract is ready)
- **Rich text:** Tiptap 3 / ProseMirror
- **Whiteboard:** a custom DOM + SVG canvas engine
- **Mind maps:** `@xyflow/react`
- **Kanban drag-and-drop:** `@dnd-kit/core`, `@dnd-kit/sortable`
- **Charts:** Recharts
- **Utilities:** date-fns, Fuse.js, clsx, tailwind-merge, class-variance-authority, html-to-image
- **Testing & audits:** Vitest, React Testing Library, user-event, Playwright, axe-core, Lighthouse, and a bundle-size analyzer script

## Architecture

```text
src/
  app/                  (routing lives in src/App.tsx; shell in components/layout)
  components/
    layout/             AppShell, Sidebar, Topbar, PresenceBadge, PageHeader
    shared/             CommentsPanel, WorkspaceGlyph, AppErrorBoundary
    ui/                 Button, Input/Field, Modal, Menu/Select/Popover/Tooltip, controls, feedback, etc.
  features/
    welcome/ dashboard/ workspaces/ projects/ tasks/ documents/ whiteboards/
    mindmaps/ calendar/ productivity/ templates/ search/ notifications/ activity/ settings/ about/
  hooks/                RuntimeBridge, useWorkspaceData, useNow, useDebouncedValue
  lib/
    collaboration/      provider contract + LocalBroadcastProvider
    content/            rich-text builders and Markdown/plain-text conversion
    domain/             pure task, focus, habit, board, analytics and NL parser logic
    export/             whiteboard SVG/PNG/JSON and workspace bundle export
    notifications/      opt-in browser Notification helpers
    persistence/        Dexie database, validation-friendly load, local session/preferences/timer
    validation/         strict Zod domain + import schemas
  store/
    slices/             session, workspace, task, content, productivity
    mutators.ts         shared activity/notification/template helpers
    worknestStore.ts    single Zustand store composed from slices
  data/                 interconnected demo seed + document/board/map/workspace templates
  tests/                setup + component tests
  types/domain.ts       strongly typed domain model
e2e/                    Playwright journeys, Phase 2/3 hardening, production smoke, reliability, axe and responsive checks
docs/phase-2/           Phase 2 baseline/after bundle, Lighthouse and axe artifacts + report
docs/phase-3/           Phase 3 reports and baseline/after bundle, Lighthouse and axe artifacts
docs/                   DEPLOYMENT.md, DEMO_SCRIPT.md, INTERVIEW_PREPARATION.md, screenshots
scripts/                Bundle analyzer, axe route audit, brand-asset generator, service-worker update verifier
public/                 favicon + PNG icons, manifest, OG PNG/SVG, service worker, robots.txt, _redirects
```

### Architecture at a glance

```mermaid
flowchart TB
  Entry["main.tsx · React 19 + StrictMode"] --> App["App.tsx · BrowserRouter, ErrorBoundary, Toaster"]
  App --> Welcome["WelcomePage (eager /)"]
  App --> Bridge["RuntimeBridge (null component)"]
  App --> Shell["AppShell · Sidebar, Topbar, overlays"]
  Shell --> Pages["Lazy route pages: Dashboard, Projects, Documents, Whiteboards, Mind maps, Calendar, Focus, Settings…"]
  Pages --> UI["Shared UI wrappers · Radix primitives · Tailwind v4 tokens"]
  Pages --> Store["useWorkNestStore · Zustand + Immer (5 slices)"]
  Shell --> UiStore["useUiStore · ephemeral overlays"]
  Bridge --> Store
  Store --> Domain["Pure domain helpers · tasks, focus, habits, board, analytics, NL parser"]
  Bridge -->|"validate with Zod"| DB[("IndexedDB worknest-db · primary + recovery/conflict copies")]
  Bridge <-->|"hello / presence / request-snapshot / snapshot / leave"| BC["BroadcastChannel · worknest.collab.v1:primary"]
  Bridge --> Local["localStorage · session, appearance, preferences, timer, document journal"]
  DB -. "dynamic import after first paint" .-> Dexie["db-*.js chunk · Dexie"]
  Pages -. "lazy chunks" .-> Heavy["Tiptap · React Flow · Recharts · Fuse palette"]
```

### State management

`useWorkNestStore` is the single client-side source of truth for domain data. It is composed from
five slices, each with a clear responsibility:

- `session`: hydration, profile selection, preferences, active workspace, timer, reset/clear, presence fields
- `workspace`: workspaces, members, projects, template creation, validated workspace import
- `task`: task CRUD, Kanban moves, subtasks, comments, attachments, My Day ordering
- `content`: documents, whiteboards, mind maps and their comments
- `productivity`: notifications, calendar events, habits, quick captures, deadline reminders

Views never duplicate tasks, project progress or deadlines. Dashboard totals, charts, My Day,
calendar items, project progress and search are all derived from the shared `AppData` object, so
updating a task in one place updates every view. Ephemeral UI (open dialogs, the active task panel,
palette visibility) lives in a small separate `useUiStore`, so opening a drawer never triggers
persistence.

`RuntimeBridge` is the only app-wide side-effect layer. It hydrates storage, connects
`BroadcastChannel`, persists and broadcasts store changes with save-generation tracking, publishes
presence heartbeats, settles elapsed focus timers and reacts to system theme changes. Persistence
code loads on demand (`src/lib/persistence/dbClient.ts`) so Dexie is not parsed before the welcome
page paints.

### Frontend-only by design

There is no custom backend, Express server, database server or fake authentication. That is a
deliberate scope choice, not a missing piece:

- Demo profiles are local identities for exploring the product from different roles.
- All data persists in the browser.
- A clean collaboration provider contract and validated workspace import/export keep the door open
  for a real backend later.

## Collaboration: what actually works

| Mode | Status | What it does |
| --- | --- | --- |
| Local mode | Shipped and default | Saves changes to IndexedDB. Same-origin tabs sync snapshots over `BroadcastChannel`. Tabs exchange presence (active page, whiteboard cursor, selected whiteboard elements). Sidebar and top bar indicators show save and sync status. |
| Demo collaboration mode | Shipped, clearly labelled | Whiteboard preview cursors and top-bar avatar stacks show scripted sample participants. They are always marked **Preview** and never mutate data. They are not connected clients. |
| Future remote mode | Interface ready, not shipped | `CollaborationProvider` and `RemoteProviderConfig` define the transport boundary for WebSocket, Hocuspocus, Yjs network provider or a hosted realtime service. No remote synchronization is claimed today. |

### How same-browser tab sync behaves

1. A new tab connects to the local `BroadcastChannel` room (`worknest.collab.v1:primary`) and announces itself with `hello`.
2. Existing tabs respond with a directed `presence` message. The new tab asks one peer for a snapshot (`request-snapshot`).
3. Local changes are persisted and broadcast (coalesced over 90 ms). Receiving tabs validate the snapshot with Zod, apply it, and save it locally without rebroadcasting, which prevents loops.
4. An incoming snapshot also cancels any pending local broadcast. If it overwrites a local edit that had not been broadcast yet, that local snapshot is kept as a `conflict:<timestamp>` copy (up to five are retained) and a toast links to Settings → Data & privacy.
5. Presence heartbeats run every 4 seconds and expire after 14 seconds. Closing or reloading a tab (`pagehide`, non-bfcache) or disconnecting sends a `leave` message so peers are removed immediately.
6. If `BroadcastChannel` is unavailable, the provider degrades to `local-only` mode and the UI reports it instead of pretending sync works.

Honest limitation: workspace snapshot sync is still last-write-wins. Conflict copies are a recovery
aid, not a merge. Concurrent edits to different fields in two tabs at the exact same moment can
still lose one version from the live workspace (the overwritten local version is preserved for
manual recovery when it had not been broadcast yet). A CRDT, for example Yjs for shared text or
board state, or an ordered operation log, is the right next step for remote or highly concurrent
collaboration.

### Whiteboard architecture

The whiteboard is a custom DOM + SVG engine rather than a canvas library. Elements are stored as an
array of `BoardElement` records (sticky, text, rect, ellipse, arrow, line, pen) with a shared
viewport transform of `{ x, y, scale }`. Pointer positions are in screen space and converted to
world space before they touch an element, so drawing stays correct while the user zooms or pans
(scale is clamped between 0.25 and 3). Arrows and connectors can attach to element centres via
`fromId`/`toId`, so they follow a sticky when it moves. Undo/redo keeps session-scoped history
snapshots (not persisted into the synced `AppData`). Moving, resizing and drawing commit element
array snapshots, which is also what connected tabs sync.

The whiteboard publishes the current cursor in world coordinates and the current selection over the
local presence channel. Connected tabs on the same board render each other's cursors, selection
outlines and names in screen space. Simulated preview cursors are separate, dashed and labelled
"Preview".

## Persistence & data integrity

- **Primary storage:** IndexedDB database `worknest-db`, `snapshots` table (`key = primary`). The snapshot includes schema version, timestamp and validated `AppData`. Dexie is loaded on demand (`dbClient.ts`, separate `db-*.js` chunk) after first paint.
- **Session/preferences/timer:** small localStorage entries per demo profile (`worknest.session.v1`, `worknest.appearance.v1`, `worknest.preferences.v1.<userId>`, `worknest.timer.v1.<userId>`) plus a short-lived `worknest.document-draft.v1.<docId>` exit journal. Keeping these separate from domain data means signing in as another demo profile does not mix UI preferences.
- **Validation:** Zod schemas validate complete snapshots, preferences, workspace bundles and whiteboard imports before they touch application state. Invalid imported files never modify existing data.
- **Recovery & conflict copies:** If IndexedDB contains unreadable data, a copy is preserved under a `recovery:<timestamp>` key before sample data is restored and the recovery note is shown. Unbroadcasted local snapshots overwritten by another tab are kept as `conflict:<timestamp>` copies (last five). Both appear in Settings → Data & privacy, where each can be downloaded as JSON or deleted. Clearing all local data is a separate confirmed action.
- **Saving:** Persistence starts immediately on local domain changes and has a `pagehide`/visibility flush as a best-effort safety net. The UI reports `saved`, `saving`, `error` and last-saved time. The document editor autosaves the title after 500 ms and the body after 650 ms, flushes both on unmount, and writes a synchronous localStorage journal on `pagehide`/`visibilitychange` so an immediate reload cannot drop pending keystrokes if IndexedDB is interrupted. A replayed journal is applied only while the persisted document is older than the journal, then removed. Markdown/JSON export flushes and exports the latest title and body even while autosave is pending.
- **Notification preferences:** In-app assignment, mention, comment and deadline notifications consult the recipient profile's stored preferences before being created (and browser notifications remain opt-in and separate). Earlier notifications stay in history.
- **Security posture:** imported text is rendered through React or the Tiptap schema (no raw HTML injection); links are restricted to `http`, `https`, `mailto` and relative URLs; file attachments store metadata only; secrets never belong in the client and none are present.

## Local setup

Requirements: Node.js 20.19+ (tested with Node 26) and npm.

```bash
git clone https://github.com/Aliahasan399/Frontend-Project-WorkNest.git
cd Frontend-Project-WorkNest
npm install
npm run dev
```

Open `http://localhost:5173`.

### Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite dev server |
| `npm run typecheck` | TypeScript project build check |
| `npm run lint` | Oxlint (React, TypeScript, hooks rules) |
| `npm test` | Vitest unit + component tests |
| `npm run test:coverage` | Vitest with V8 coverage |
| `npm run test:e2e` | Playwright E2E (builds and serves preview on port 4173) |
| `npm run audit:bundle` | Summarize production assets (raw / gzip / brotli); pass `--json <path>` to save |
| `npm run audit:a11y` | Run axe-core WCAG 2.2 A/AA audit across 25 views on `http://127.0.0.1:4173` |
| `npm run audit:lighthouse:mobile` | Lighthouse mobile JSON report for a running preview (set `CHROME_PATH` if needed) |
| `npm run audit:lighthouse:desktop` | Lighthouse desktop JSON report for a running preview |
| `npm run verify:sw-update` | Build v1 + v2, verify stamped SW update replaces old caches and still reloads offline |
| `npm run verify:sw-update:pages` | Same two-build SW update/offline check under the GitHub Pages base path |
| `npm run verify:deploy-config` | Validate Vercel/Netlify config, dist outputs, metadata/manifest links, SW stamping & pre-cache integrity |
| `npm run verify:deploy-config:pages` | Validate GitHub Pages base-prefixed build, 404 fallback, manifest and SW scope/cache integrity |
| `npm run generate:brand-assets` | Regenerate PNG OG cover + PWA icons from the SVG sources |
| `npm run build` | Type-check and production build to `dist/` (root base for local/Vercel/Netlify) |
| `npm run build:pages` | Type-check and production build with GitHub Pages base `/Frontend-Project-WorkNest/` |
| `npm run preview` | Serve the root production build |
| `npm run preview:pages` | Serve a GitHub Pages-built `dist/` under `/Frontend-Project-WorkNest/` with 404 fallback semantics |
| `npm run test:e2e:pages` | Build Pages base and run GitHub Pages-specific Playwright tests |
| `npm run check` | Typecheck + lint + unit tests + production build |

First E2E run needs Chromium: `npx playwright install chromium`. To run `e2e/production-smoke.spec.ts` against a live deployment instead of the local preview, set `PLAYWRIGHT_BASE_URL=https://your-domain` (or the full GitHub Pages project URL; see `docs/DEPLOYMENT.md`).

## Testing

- **Unit tests** (62 across 10 files) cover task creation/update/deletion/filtering/sorting, project progress and stats, My Day ordering, workspace isolation, template creation, document CRUD and comments, whiteboard edit/duplicate and SVG/JSON export, board element structural equality, mind map cycle prevention and branch operations, workspace bundle validation/import, calendar events, habits/streaks, quick-capture conversion, notifications and per-profile notification preference filtering, natural-language parsing, focus timer computations, store-level focus timer flows, concurrent store hydration / recovery-note handling, `LocalBroadcastProvider` hello/presence/snapshot/leave/TTL/unsupported behavior with a fake BroadcastChannel, and base-path/redirect-restore helpers for GitHub Pages.
- **Component tests** cover buttons/loading state, confirmation dialogs, comment add/reply/resolve/edit interactions, and creating a task through the real form and store.
- **End-to-end tests** (26 root-base Playwright tests across 6 specs + 3 GitHub Pages base-path tests in `e2e/github-pages.spec.ts`) cover:
  - seven core journeys (onboarding, project/task management, whiteboard creation/connection/undo/export, document editing and persistence, cross-tab local sync and reload durability, focus timer flow, command palette/templates/notifications/settings persistence);
  - five Phase 2 hardening journeys (document title/body autosave + immediate-reload journal + pending-draft export, whiteboard SVG/PNG/JSON export + validated JSON import round trip + invalid import rejection + undo, offline service-worker shell/app, invalid IndexedDB recovery copy download/delete, notification preference persistence);
  - six Phase 3 reliability checks (blocked IndexedDB fallback + error banner, unsupported BroadcastChannel local-only mode, deterministic conflict-copy preservation + download + toast action, workspace export/import with fresh IDs, tab-close presence removal, stamped SW cache version/no placeholder);
  - three production-release smoke tests (fresh profile: metadata/assets/deep-link guard/workspace switching/all major routes/direct reloads/mobile nav/zero console errors, failed requests or HTTP ≥400; existing profile: stored session + domain edit survive new page and reload; deployed shell: stamped SW base/scope/pre-cache, cache entries inside base path, offline welcome reload, and Vercel headers only when targeting a non-GitHub-Pages deployment URL);
  - an axe-core regression spec over 11 key views/dialogs/dark theme, and four responsive/keyboard/reduced-motion checks at 390×844 and 768×1024;
  - three GitHub Pages-specific tests: base-prefixed metadata/manifest/icons/resource requests/service-worker scope+cache; 404.html fallback (service workers blocked) + direct nested routes/refresh/back-forward/all major modules/mobile; IndexedDB persistence, same-browser BroadcastChannel two-tab sync and offline nested-route reload.
- **Service worker update check:** `npm run verify:sw-update` (root) and `npm run verify:sw-update:pages` (GitHub Pages base) each build two versions, verify registration scope/script URL and cache entries stay in base path, activate the new worker, confirm the old cache is gone and reload offline with the new worker.

### Phase 5 local verification results (December 19, 2026)

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | Passed: 358 packages, 0 vulnerabilities |
| TypeScript | `npm run typecheck` | Passed: 0 errors |
| Lint | `npm run lint` | Passed: 0 errors, 52 pre-existing advisory warnings |
| Unit + component tests | `npm test` | **62 passed** across 10 files |
| Root build | `npm run build` | Passed |
| Root deploy config | `npm run verify:deploy-config` | **43 passed, 0 failed** (Vercel/Netlify configs preserved) |
| GitHub Pages build | `GITHUB_PAGES=true npm run build` / `npm run build:pages` | Passed: Vite base `/Frontend-Project-WorkNest/` |
| GitHub Pages deploy config | `npm run verify:deploy-config:pages` | **46 passed, 0 failed** (base-prefixed HTML/assets, manifest, 404.html, SW `BASE_PATH`/precache/cache scope) |
| Root Playwright suite | `npx playwright test` | **26 passed** |
| GitHub Pages Playwright suite | `npm run test:e2e:pages` | **3 passed** |
| Production smoke on local Pages simulator | `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4186/Frontend-Project-WorkNest/ WORKNEST_HOSTING=github-pages npx playwright test e2e/production-smoke.spec.ts` | **3 passed** |
| SW two-build update (root / GitHub Pages base) | `npm run verify:sw-update` / `npm run verify:sw-update:pages` | Both passed: cache replacement, old-cache purge, `offlineReload: true`, project-scoped worker URL/scope |
| axe on local Pages build | `node scripts/axe-audit.mjs http://127.0.0.1:4187/Frontend-Project-WorkNest --json docs/phase-5/axe-local.json` | **25 views, 0 violation groups** |

### Phase 5 live GitHub Pages verification (December 20, 2026)

Live URL: **https://aliahasan399.github.io/Frontend-Project-WorkNest/**: first production deployment from `main` merge commit `574c03f` (`Deploy to GitHub Pages` run [`50647635250`](https://github.com/Aliahasan399/Frontend-Project-WorkNest/actions/runs/50647635250), **success**). Full evidence, commands and artifact paths are in [`docs/phase-5/PRODUCTION_VERIFICATION.md`](docs/phase-5/PRODUCTION_VERIFICATION.md) and [`docs/phase-5/REPORT.md`](docs/phase-5/REPORT.md).

| Live check | Command / source | Result |
| --- | --- | --- |
| Production smoke | `PLAYWRIGHT_BASE_URL=https://aliahasan399.github.io/Frontend-Project-WorkNest/ WORKNEST_HOSTING=github-pages npx playwright test e2e/production-smoke.spec.ts` | **3 passed** (fresh profile, existing profile, deployed shell/SW/offline) |
| GitHub Pages base-path suite | `PLAYWRIGHT_BASE_URL=… npx playwright test --config playwright.pages.config.ts` | **3 passed** (base path/assets/manifest/SW scope+cache, 404 fallback + nested routes/refresh/back-forward/all modules/mobile, IndexedDB + BroadcastChannel + offline nested route) |
| Lighthouse mobile | `npx lighthouse <live URL> --only-categories=performance,accessibility,best-practices,seo …` | **100 · 100 · 100 · 100**; CLS 0, LCP 0.5 s (`docs/phase-5/lighthouse-mobile.json`) |
| Lighthouse desktop | same with `--preset=desktop` | **100 · 100 · 100 · 100**; CLS 0, LCP 0.4 s (`docs/phase-5/lighthouse-desktop-final.json`; first run varied to 80 from a transient welcome-layout shift, rerun 97, final 100; artifacts preserved) |
| Accessibility | `node scripts/axe-audit.mjs <live URL> --json docs/phase-5/axe-live.json` | **25 views, 0 WCAG violation groups** |
| HTTP/assets/PWA/SW | `node scripts/verify-pages-live.mjs <live URL> --json docs/phase-5/live-http-checks.json` | **9/9 probes passed**; base 200, nested route documented GitHub Pages 404 fallback, entry JS/CSS, `sw.js`, manifest, favicon, OG PNG, robots 200; GitHub Pages `max-age=600`, no custom Vercel headers claimed |
| Service worker (first live deployment) | fetched live `sw.js` | `BASE_PATH=/Frontend-Project-WorkNest/`, stamped `BUILD_ID=e315aa91d05b`, no `__WORKNEST_*` placeholder, 3 pre-cache entries |
| Second-deployment SW replacement | release workflow stamps `WORKNEST_BUILD_NONCE=${{ github.sha }}`; first/second deployment artifacts replayed | **Verified**: `e315aa91d05b` → `6841d2a8c87e`, old cache removed, `offlineReload: true`, no base-escape entries (`docs/phase-5/sw-update-live.json`) |

### Phase 3 verification results (December 18, 2026)

Full Phase 3 details and baseline comparisons are in [`docs/phase-3/REPORT.md`](docs/phase-3/REPORT.md).

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | Passed: 0 errors |
| Lint | `npm run lint` | Passed: 0 errors, 52 advisory warnings (classification in Phase 3 report: 13 refs, 24 set-state-in-effect, 12 Date purity, 3 Fast Refresh) |
| Unit + component tests | `npm test` | **58 passed** across 9 files |
| End-to-end tests | `npx playwright test` | **25 passed** (7 journeys + 5 Phase 2 + 6 reliability + 2 production smoke + 1 axe regression + 4 responsive/keyboard/reduced-motion) |
| Service worker update | `npm run verify:sw-update` | Passed: new cache replaces old, offline reload true |
| Production build | `npm run build` | Succeeded: entry `900.4 kB` raw / `266.2 kB` gzip (Phase 2 `997.1 / 296.2`); all assets `790.7 kB` gzip; lazy `db-*.js` 97.0 kB / 30.6 kB gzip |
| axe-core audit | `npm run audit:a11y` | **0 violations across 25 views** (`docs/phase-3/axe-after.json`); E2E axe spec adds 11 views/dialogs/dark theme, 0 violations |
| Lighthouse mobile | `npm run audit:lighthouse:mobile` | **Performance 99 · Accessibility 100 · Best Practices 100 · SEO 100**; FCP/LCP 0.9 s, TBT 110 ms, CLS 0 (`docs/phase-3/lighthouse-mobile.json`) |
| Lighthouse desktop | `npm run audit:lighthouse:desktop` | **100 · 100 · 100 · 100**; FCP/LCP 0.3 s, TBT 40 ms, CLS 0 (`docs/phase-3/lighthouse-desktop.json`) |
| Production preview QA | `e2e/production-smoke.spec.ts` | Fresh & existing profile flows pass with zero console errors, failed requests or HTTP ≥400 responses; direct URL access + refresh verified on nested routes |
| Live deployment QA | n/a | **Not performed in Phase 3**: no Vercel/Netlify credentials or deployment URL in that environment. Live GitHub Pages QA was performed later in Phase 5 (table above). |

Lighthouse performance scores vary on a loaded Windows host (one mobile run under load reported 87 with TBT 530 ms), so saved artifacts are from the final stable idle run; the font-loading CLS race was removed with `font-display: optional`. The build still prints an advisory that the entry chunk is larger than 500 kB (gzip 266 kB; shared React shell, store, Zod, seed data) and a Rolldown directive note from a React runtime dependency; neither affects correctness. Run `npm run check`, `npx playwright test`, `npm run verify:sw-update` and the `audit:*` scripts to reproduce the results.

## Build & deployment

```bash
# Local / Vercel / Netlify (root base)
npm run build
npm run preview   # http://localhost:4173

# GitHub Pages project site (base /Frontend-Project-WorkNest/)
npm run build:pages
npm run preview:pages   # http://127.0.0.1:4180/Frontend-Project-WorkNest/
```

The output in `dist/` is a static single-page app. Full instructions for GitHub Pages (primary),
Vercel/Netlify alternatives, base-path routing, 404 fallback, service-worker scopes, header
differences, post-deploy smoke commands and rollback steps are in
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

- **GitHub Pages (primary):** `.github/workflows/deploy-pages.yml` deploys `main` to GitHub Pages using official `actions/configure-pages@v6`, `actions/upload-pages-artifact@v5` and `actions/deploy-pages@v5` (with checkout/setup-node v7, Node 22). It runs `npm ci`, typecheck, lint, unit tests, `npm run build` with `GITHUB_PAGES=true`, `npm run verify:deploy-config:pages` and dist assertions before publishing. Pages source is **GitHub Actions** (`build_type: workflow`); no token or backend is required. Live site: `https://aliahasan399.github.io/Frontend-Project-WorkNest/` (deployed and verified; each `main` deployment also stamps `WORKNEST_BUILD_NONCE=${{ github.sha }}` so service-worker cache replacement can be verified release to release).
  - Vite base path is `/Frontend-Project-WorkNest/` for Pages builds only; `BrowserRouter` uses the matching `basename`; the manifest uses relative `id`/`start_url`/`scope`/icon paths; the service worker registers at `/Frontend-Project-WorkNest/sw.js` scoped to `/Frontend-Project-WorkNest/` with every cached URL inside the base path.
  - GitHub Pages has no SPA rewrite: nested direct requests and refreshes receive the generated `404.html` (HTTP 404), which redirects to the project base and restores the clean URL client-side; once the service worker is installed it serves the cached shell. GitHub Pages also cannot apply custom cache or security headers, so the `vercel.json`/`netlify.toml` headers do not apply there.
- **Vercel (alternative, unchanged):** valid `vercel.json` defines the `/(.*)` → `/index.html` SPA rewrite, long-lived immutable caching for `/assets/(.*)`, revalidation for `/`, `/index.html`, `/sw.js`, and security headers. Build command `npm run build`, output `dist`.
- **Netlify (alternative, unchanged):** `netlify.toml` sets build command `npm run build`, publish directory `dist`, Node 22, cache/security headers; `public/_redirects` (`/* /index.html 200`) is copied into `dist/` for SPA routing.
- **Brand/metadata assets:** `og-cover.png` (1200×630), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon.svg`, `manifest.webmanifest`, `robots.txt`; regenerate PNGs from SVG sources with `npm run generate:brand-assets`.
- **Live deployment status:** the GitHub Pages site is deployed from `main` and live-verified (production smoke, base-path suite, Lighthouse, axe, HTTP/PWA/SW probes). Actual evidence is saved under `docs/phase-5/`; rerun live checks with `PLAYWRIGHT_BASE_URL=https://aliahasan399.github.io/Frontend-Project-WorkNest/ npx playwright test e2e/production-smoke.spec.ts` and `node scripts/verify-pages-live.mjs`.

The app has no developer-specific absolute paths and needs no runtime environment variables.

### PWA / offline shell

`public/manifest.webmanifest` makes the app installable (PNG + maskable icons) under both root and
GitHub Pages project base paths. In production builds, `public/sw.js` is registered with the
base-derived URL and scope and caches the shell, same-origin static assets inside the base path and
an explicit pre-cache list; navigation requests fall back to cached `${BASE_PATH}index.html`
offline. Development mode intentionally does not register a service worker.

The Vite build (`stampServiceWorker` in `vite.config.ts`) stamps a deterministic 12-char build id,
active `BASE_PATH` and base-prefixed pre-cache list into `dist/sw.js`
(`worknest-shell-<id>`). New releases install a fresh cache with entry JS/CSS and the on-demand
IndexedDB chunk, call `skipWaiting()`/`clients.claim()`, and delete older shell caches on activate.
`npm run verify:sw-update` and `npm run verify:sw-update:pages` build two versions against one
server, trigger `registration.update()`, assert project-scoped registration/cache replacement, and
reload offline with the new worker. Lazy route chunks still cache on first online visit, so visited
route chunks work offline and unvisited lazy routes need one online load.

The offline path is also covered by Playwright on the root preview and under the GitHub Pages base
path: tests wait for worker control, enter the workspace online, reload offline (including a visited
nested route under `/Frontend-Project-WorkNest/`), and verify the page renders from cache +
IndexedDB. Tested update behavior: worker update takes effect on activation/reload; a fresh page
reload after the update serves the new version.

## Release

WorkNest is released as **v1.0.0**, an annotated Git tag on the production-verified `main` commit
`91ae1d18269b4eb5f680a0c7a343a443763a8598`. The GitHub Release with the live URL and verification
summary is at
https://github.com/Aliahasan399/Frontend-Project-WorkNest/releases/tag/v1.0.0.

Release history (all merged with merge commits, no squash or rebase):

- PR #1 (`phase-3/production-release`) merged as `dd5b69c`: Phase 2 + Phase 3 engineering quality and production release.
- PR #2 (`phase-4/public-launch`) merged as `ca58b83`: Phase 4 launch checklist, deploy verification and learning track.
- PR #3 (`phase-5/github-pages-deployment`) merged as `574c03f`: GitHub Pages base-path build, scoped PWA/service worker, 404 fallback and deployment workflow. First production deployment.
- PR #4 (`phase-5/live-release-verification`) merged as `5a80217`: live verification, deployment build nonce and absolute Open Graph metadata. Second production deployment.
- PR #5 (`phase-5/release-verification-followup`) merged as `91ae1d1`: E2E font-abort robustness and second-deployment service-worker replacement evidence. Tagged `v1.0.0`.

### Live verification commands

```powershell
$env:PLAYWRIGHT_BASE_URL = "https://aliahasan399.github.io/Frontend-Project-WorkNest/"
npx playwright test e2e/production-smoke.spec.ts
npx playwright test --config playwright.pages.config.ts
node scripts/verify-pages-live.mjs "https://aliahasan399.github.io/Frontend-Project-WorkNest/" --json docs/phase-5/live-http-checks.json
```

### Learning & presentation

`docs/LEARNING_TRACK.md` (module-by-module architecture, files, data flow, exercises, testing and
review protocol), `docs/DEMO_SCRIPT.md` (2-3 minute demo plan) and
`docs/INTERVIEW_PREPARATION.md` (question bank and codebase deep dives).

## Screenshots

| | |
| --- | --- |
| Welcome / demo entry | ![Welcome screen](docs/screenshots/welcome.png) |
| Dashboard | ![Dashboard](docs/screenshots/dashboard.png) |
| Kanban project board | ![Project board](docs/screenshots/board.png) |
| Collaborative whiteboard | ![Whiteboard editor](docs/screenshots/whiteboard.png) |
| Rich text document editor | ![Document editor](docs/screenshots/document.png) |
| Calendar | ![Calendar](docs/screenshots/calendar.png) |
| Mind map | ![Mind map editor](docs/screenshots/mindmap.png) |
| Focus timer | ![Focus timer](docs/screenshots/focus.png) |
| My Day planner | ![My Day planner](docs/screenshots/myday.png) |
| Templates library | ![Templates library](docs/screenshots/templates.png) |
| Settings | ![Settings](docs/screenshots/settings.png) |
| Mobile dashboard (390px) | ![Mobile dashboard](docs/screenshots/mobile-dashboard.png) |

## Known limitations

- Demo profiles are not authentication. Browser storage is not encrypted cloud storage and is readable by anyone with access to this browser profile.
- Remote or multi-device collaboration is not implemented. Cross-tab sync works only between same-origin tabs in the same browser profile.
- Snapshot sync is last-write-wins, not a CRDT. Conflict copies preserve unbroadcasted local snapshots for manual recovery, but they do not merge concurrent edits. See the collaboration section for the recommended evolution.
- GitHub Pages returns HTTP 404 on first direct nested-route requests via the generated `404.html` fallback and does not support custom `Cache-Control` or security headers. Observed live responses use GitHub Pages defaults (`max-age=600`) and no Vercel-specific headers are claimed. Vercel and Netlify configs remain usable alternatives but were not deployed.
- The entry bundle is still `900.4 kB` raw / `266.2 kB` gzip (React DOM, Zod, seed data, store slices, router, Sonner, tailwind-merge, date-fns, welcome page). Heavy editors and charts are lazy-loaded; Zod, seed data and templates remain synchronous by design. Vite prints its >500 kB chunk advisory.
- 52 advisory lint warnings remain: 13 latest-callback refs during render, 24 intentional state resets in effects, 12 `Date.now()`/`new Date()` purity warnings in render, and 3 Fast Refresh mixed-export warnings. All correctness-oriented hook and immutability warnings were fixed; see `docs/phase-3/REPORT.md` for the classification.
- The service worker pre-caches the shell, entry assets and IndexedDB chunk; lazy routes and chunks still cache on demand, so unvisited lazy routes need an online visit before offline use. Worker updates apply on activation/reload.
- Fonts use `font-display: optional` to keep layout shift at zero; on a slow first visit the system fallback may be shown until the bundled Manrope and Fraunces files are cached for the next visit.
- Persistence has a schema version (`schemaVersion: 1`) and rejects unknown or invalid shapes, but there is no automated data-migration framework for future schema versions yet.
- Lighthouse performance scores vary with host load; run the bundled audit commands on an idle machine for comparable numbers.
- Task attachments store names, sizes and MIME types only; contents are not uploaded or persisted.
- Browser notifications are opt-in and best-effort; reliable background push needs a service-worker push service with a backend.
- The natural-language quick task parser is intentionally rule-based and local. It recognises documented phrases (today, tonight, tomorrow, day after tomorrow, in N days/weeks, next week, next/on/by weekday, on/by Month Day, urgent/asap, high/medium/low priority, p1-p4) and does not claim to be AI.
- Whiteboard touch gestures support single-pointer drawing and toolbar zoom; two-finger pinch zoom is handled for trackpads via Ctrl/⌘ + wheel, not dedicated touch pinch math.
- PNG mind map export uses `html-to-image`; if a browser blocks that rasterisation, JSON export still preserves the full diagram.
- The seeded sample dates are relative to the day the data is first created or reset so the workspace always looks current.

## Future improvements

- Implement a remote `CollaborationProvider` (WebSocket/Hocuspocus/Yjs) with authentication tokens fetched from a trusted backend, never embedded in client code.
- Move shared document and whiteboard state to CRDTs with awareness and offline reconciliation (see `docs/INTERVIEW_PREPARATION.md` → Yjs migration notes).
- Add a real backend/service layer using the existing domain schemas and import validation, plus server-side authorization and audit logs.
- Split remaining entry weight where safe (async Zod/seed/template boundaries) without making core store actions racy; keep measuring before adopting manual vendor chunks.
- Add schema migrations for future `AppData` versions; i18n; visual regression snapshots plus Firefox/WebKit Playwright projects; manual screen-reader QA in the CI release checklist.
- An optional AI provider interface for document summaries, action-item extraction and project planning, executed server-side; never fake AI features in the client.
- Version history and restore for documents and boards; recurring tasks and dependencies; a workload view.
- Uploaded attachments via object storage with malware scanning and signed URLs.

## License

MIT © 2026 Ali Ahasan Md Moshiur Rahaman

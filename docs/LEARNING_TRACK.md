# WorkNest Personalized Practical Learning Track

This track is built from the real WorkNest codebase and complements `docs/INTERVIEW_PREPARATION.md`. The goal is **understanding through small, verifiable changes** — not generating more app features or copying solutions.

## How to use this track

1. Pick one module per 60–90 minute session. Read the listed files before touching code.
2. Timebox the exercise first (25–45 min) and write down your plan/hypotheses before editing.
3. Do **not** ask for or paste a full solution. Ask for hints, failing-test interpretation or review of your attempt.
4. Every exercise has acceptance criteria and a test expectation. Run the existing checks after your change (`npm run typecheck`, `npm run lint`, `npm test`, and the relevant Playwright spec/build).
5. When you submit a solution, send the diff, command outputs, how you tested manually, and reflection answers. I will review against correctness, data-flow boundaries, accessibility, tests, and trade-offs — not just “does it compile.”

### Suggested schedule (8 sessions)

| Session | Modules | Focus |
| --- | --- | --- |
| 1 | 1–2 | App shell, routing, Zustand/Immer state boundaries |
| 2 | 3–4 | Persistence, IndexedDB/localStorage, RuntimeBridge lifecycle |
| 3 | 5–6 | BroadcastChannel protocol, onboarding & preferences |
| 4 | 7–8 | Derived dashboard data, Kanban/tasks/drag-and-drop & accessible alternatives |
| 5 | 9–10 | Tiptap documents + autosave; whiteboard engine |
| 6 | 11–12 | React Flow mind maps; calendar, My Day, NL parser, focus & habits |
| 7 | 13–14 | Command palette/templates/import-export; notifications preferences |
| 8 | 15–16 | PWA/service worker/release checks; accessibility, performance, testing capstone |

---

## Module 1 — App shell, routing & error boundary

**Architecture:** `src/main.tsx` mounts React 19 in `StrictMode`; `src/App.tsx` owns `BrowserRouter`, providers (`TooltipProvider`, `Toaster`, `RuntimeBridge`, `AppErrorBoundary`) and route definitions. Persistent workspace routes live under `/app` behind `RequireSession`; the layout route loads `AppShell`; heavy pages are lazy-loaded with `React.lazy` and a `Suspense` fallback (`PageSkeleton` inside `AppShell`). `CommandPalette` is lazy-mounted after first open.

**Important files:** `src/main.tsx`, `src/App.tsx`, `src/components/layout/AppShell.tsx`, `src/components/layout/Sidebar.tsx`, `src/components/layout/Topbar.tsx`, `src/components/shared/AppErrorBoundary.tsx`, `src/features/welcome/NotFoundPage.tsx`.

**Data flow:** URL → React Router route → `RequireSession` (store `hydrated`/`currentUserId`) → `AppShell` layout + lazy page → page reads store selectors/actions. Navigation errors bubble to `AppErrorBoundary` (class component with `getDerivedStateFromError`/`componentDidCatch`).

**Why chosen:** Route-level splitting keeps Tiptap/React Flow/Recharts/Fuse out of the welcome entry; `RequireSession` is a simple demo session guard, not security. A lazy `AppShell` split was measured and rejected (asset fragmentation).

**Exercise (M1):** Add a small “route loading fallback” improvement: make the Suspense fallback for `/app/my-day` use the same accessible loading semantics as the other pages (`role="status"`, readable label, similar dimensions). Acceptance: no layout jump, keyboard/screen-reader-friendly, no console warnings.

**How to test:** Run app, simulate slow network/throttled CPU or temporarily delay lazy import; verify fallback text/role before page loads. Run `npx playwright test e2e/responsive.spec.ts` and the relevant journey.

**Submit for review:** Diff of `App.tsx`/`AppShell.tsx` (or chosen solution), screenshot or trace of loading state, and reason for reuse vs new component.

---

## Module 2 — Store core: Zustand + Immer slices, mutators & selectors

**Architecture:** `src/store/worknestStore.ts` composes five slices (`sessionSlice`, `workspaceSlice`, `taskSlice`, `contentSlice`, `productivitySlice`) over one `AppData` graph using Zustand + Immer. Shared cross-slice logic lives in `mutators.ts` (`recordActivity`, `addNotification`, `notifyCommentAudience`, `appendTemplateProject`, clone helpers). `useUiStore.ts` holds ephemeral UI state outside persistence. Hooks in `useWorkspaceData.ts` wrap selectors + `useMemo`.

**Important files:** `src/store/worknestStore.ts`, `src/store/types.ts`, `src/store/slices/*.ts`, `src/store/mutators.ts`, `src/store/useUiStore.ts`, `src/hooks/useWorkspaceData.ts`, `src/types/domain.ts`, `src/lib/domain/*.ts`, `src/store/worknestStore.test.ts`.

**Data flow:** Component event → slice action (`set((draft) => …)`) → Immer produces new `state.data` → subscribed components re-render via selectors; `RuntimeBridge` detects new data and persists/broadcasts. Pure helpers derive counts/progress/filters without storing duplicates.

**Why chosen:** One source of truth for dashboard/projects/calendar/search; Immer keeps nested updates readable while preserving immutable snapshots for undo/change detection. Ephemeral UI state separate so dialogs never trigger saves.

**Exercise (M2):** Implement a pure domain helper `getProjectHealth(project, tasks, now)` returning `{ completionRate, overdueCount, dueSoonCount, label }` for the current workspace, using existing helpers where possible. Use it in one existing view (e.g., project card badge) without adding persisted fields. Add 3–4 unit tests covering zero tasks, all done, overdue and due-soon boundaries. No stored derived state allowed.

**How to test:** Unit tests in `src/lib/domain/` or store tests; run `npm test`, `npm run typecheck`; manually verify project overview/list shows same data as dashboard counts.

**Submit for review:** Helper + tests + UI diff; explain why you kept it derived rather than in `Project`.

---

## Module 3 — Persistence: IndexedDB, Dexie, Zod, journals & recovery copies

**Architecture:** `src/lib/persistence/dbClient.ts` dynamically imports `db.ts` (Dexie database `worknest-db`, `snapshots` table keyed by `key`), keeping Dexie in an async `db-*.js` chunk. `loadStoredAppData` validates with `parseAppData` (Zod); invalid data is copied to `recovery:<timestamp>` before sample data is seeded. `saveAppData` writes `primary`; `saveConflictCopy` stores bounded `conflict:*` copies (max 5). `localState.ts` manages localStorage keys for session/appearance/preferences/timer/document draft journal. `errors.ts` maps quota/storage errors to user messages.

**Important files:** `src/lib/persistence/{dbClient,db,errors,localState}.ts`, `src/lib/validation/schemas.ts`, `src/features/settings/SettingsPage.tsx` (Data & privacy), `src/features/documents/DocumentEditorPage.tsx`, `src/store/hydration.test.ts`.

**Data flow:** App start → `hydrate()` dynamically loads DB → read/validate `primary` → session/preferences/timer from localStorage → set store. Edits → store → `RuntimeBridge` save loop → `saveAppData`. Exit while editing → synchronous localStorage journal + async save; next mount replays journal only if persisted doc isn't newer.

**Why chosen:** IndexedDB gives async, larger structured storage; localStorage handles small synchronous boot/session data; Zod enforces runtime safety at untrusted boundaries; dynamic import removes Dexie from the critical entry.

**Exercise (M3):** Add a `quotaEstimate()` helper in persistence that safely calls `navigator.storage?.estimate?.()` and returns `{ usedMb, quotaMb } | null`. Surface it in Settings → Data & privacy as a small “Approx. storage used” line that degrades to nothing when unsupported. Include a unit test with mocked `navigator.storage.estimate` missing and resolved.

**How to test:** `npm test`; manual check in Chrome DevTools → Application → Storage; verify unsupported browser path does not throw. Do not block UI on estimate.

**Submit for review:** Diff + test output + explanation of optional chaining/fallback decisions.

---

## Module 4 — RuntimeBridge & application lifecycle

**Architecture:** `src/hooks/RuntimeBridge.tsx` renders `null` and owns app-wide effects: hydrate on mount, connect `LocalBroadcastProvider` once, subscribe to store changes for persistence + 90 ms broadcast coalescing, presence heartbeat publish every 4 s, focus timer settlement every 500 ms, system theme `matchMedia` listener. It uses refs (`remoteDataRef`, `unbroadcastLocalRef`, `broadcastTimerRef`, `navigateRef`) to avoid stale closures and loops.

**Important files:** `src/hooks/RuntimeBridge.tsx`, `src/lib/persistence/dbClient.ts`, `src/lib/collaboration/*`, `src/lib/domain/focus.ts`, `src/store/slices/sessionSlice.ts`, `src/hooks/useNow.ts`.

**Data flow:** Local store change → subscription sees new `state.data`, schedules save (generation counter controls status) and broadcast → remote snapshot path marks `remoteDataRef` so applying it saves without re-broadcasting. `pagehide` flushes dirty state and (non-bfcache) disconnects provider with `leave`. Elapsed timer → `completeTimer()` logs session and transitions to break.

**Why chosen:** Keeping side effects out of components prevents duplicate saves and makes StrictMode double-effects manageable (hydration coalesced). Ref-based latest values avoid re-subscribing timers/listeners every render.

**Exercise (M4):** Add an online/offline status indicator hook (`useOnlineStatus`) and display a small “You are offline — changes stay local” notice in `AppShell` (not a modal) when `navigator.onLine === false`. Make sure it does not interfere with the existing persistence error banner, respects accessibility (`role="status"`), and updates on `online`/`offline` events. Add a component/Playwright check if practical.

**How to test:** Manual DevTools Network → Offline / Online; `npm test`; production smoke/offline check still passes. Verify event listeners cleanup on unmount.

**Submit for review:** Hook + diff, accessibility roles, cleanup behavior and manual test notes.

---

## Module 5 — Local collaboration: BroadcastChannel protocol & conflict copies

**Architecture:** `src/lib/collaboration/localProvider.ts` implements `CollaborationProvider` over `BroadcastChannel('worknest.collab.v1:primary')` with message kinds `hello`, `presence`, `leave`, `request-snapshot`, `snapshot`. Heartbeats run every 4 s; peers expire after 14 s. `getCollaborationProvider()` returns one provider per tab. Whiteboard presence includes cursor/selection; RuntimeBridge validates snapshots with Zod and handles unbroadcasted local edit conflicts by saving `conflict:*` copies and toasting.

**Important files:** `src/lib/collaboration/{index,localProvider,provider}.ts`, `src/lib/collaboration/localProvider.test.ts`, `src/hooks/RuntimeBridge.tsx`, `src/features/whiteboards/{WhiteboardCanvas,WhiteboardEditorPage}.tsx`, `e2e/journeys.spec.ts` (test 5), `e2e/reliability.spec.ts`.

**Data flow:** New tab `hello` → existing tab presence reply → new tab `request-snapshot` → peer sends `snapshot` → new tab validates/applies. Local edits broadcast after 90 ms; receivers stop echo by marking remote data. Leaving sends `leave`; stale peers age out.

**Why chosen:** Real same-browser tab sync with zero backend; interface allows future remote provider. Snapshot sync is simple, but last-write-wins — conflict copies are safety, not merge.

**Exercise (M5):** Add a non-persisted “connection test” helper or UI state showing the last snapshot direction/timestamp in the Settings Data panel (e.g., “Last local save” already exists; add “Last tab sync received: hh:mm:ss” from a new ephemeral UI field). Do not persist it or broadcast it; validate the incoming snapshot timestamp/message. Add a unit test for a malformed message (wrong `kind`/missing `from`) being ignored safely.

**How to test:** `npx vitest run src/lib/collaboration/localProvider.test.ts`; open two tabs, edit, check timestamp updates only in receiver; close tab and verify presence removal within a few seconds. Never claim remote sync.

**Submit for review:** Provider/store diff + fake-channel test + explanation of why this is ephemeral.

---

## Module 6 — Onboarding, profiles, settings & preferences

**Architecture:** `WelcomePage.tsx` handles demo profile selection, workspace start mode (existing/create/join), optional tour, reset; it uses `signIn`, `createWorkspace`, `resetDemoData`. `SettingsPage.tsx` tabs cover Profile, Appearance, Productivity, Notifications, Workspace and Data & privacy. Appearance is applied via `applyAppearanceToDocument` (`data-theme`, accent, density); preferences are per profile in localStorage; theme boot script in `index.html` avoids flash.

**Important files:** `src/features/welcome/{WelcomePage,GuidedTour}.tsx`, `src/features/settings/SettingsPage.tsx`, `src/lib/persistence/localState.ts`, `src/store/slices/sessionSlice.ts`, `src/index.css`, `src/features/notifications/NotificationsDrawer.tsx`.

**Data flow:** Profile selection/start mode → local component state → `signIn(profileId, options)` → store/session localStorage → navigate `/app`. Preference toggles call `updatePreferences(patch)` → merge with defaults → save per-user key → apply appearance or timer duration; notification switches affect `addNotification` categories.

**Why chosen:** Per-profile localStorage prevents profile A's theme/preferences leaking into profile B; demo auth is explicitly labelled, not pretending security.

**Exercise (M6):** Add a “reset this tab's preferences” button in Settings → Appearance that calls existing `resetPreferences()` after a confirmation dialog, and ensures the theme/accent/density and timer durations visibly update. Do not clear workspace data. Verify keyboard focus returns correctly after dialog close/cancel.

**How to test:** Manual toggle dark/cobalt/compact, reset; `npm test`; keyboard-only check via Playwright (open confirmation, Escape, focus return).

**Submit for review:** Diff, before/after values, confirmation/focus notes.

---

## Module 7 — Dashboard & derived analytics

**Architecture:** `DashboardPage.tsx` composes derived data from `useWorkNestStore` selectors and helpers in `src/lib/domain/{tasks,focus,analytics}.ts`: daily overview stats, project pulse, upcoming deadlines, completion chart, recent activity, My Day. Recharts is lazy-loaded through the route chunk (`BarChart`). Empty/loading states and quick add (natural-language parser) are integrated.

**Important files:** `src/features/dashboard/DashboardPage.tsx`, `src/lib/domain/{tasks,analytics,focus}.ts`, `src/lib/domain/naturalLanguage.ts`, `src/components/shared/*`, `src/features/productivity/MyDayPage.tsx`.

**Data flow:** Store `data.tasks/projects/events/focusSessions/activities` → filtered by active workspace/user → pure helpers compute stats/trend/deadlines → charts/cards render. Quick add string → `parseQuickTaskInput` → `createTask` store action → persists/syncs.

**Why chosen:** Derived metrics cannot drift from source tasks; pure helpers are easy to unit test without React; charts lazy-loaded.

**Exercise (M7):** Add a pure helper `getCompletionByPriority(tasks)` returning counts/completion rate per priority, render a small accessible summary (text/table or list—not color-only chart) on Dashboard, and add unit tests for empty, mixed and all-done inputs.

**How to test:** `npm test`; dashboard updates when you complete/create a task; run axe/Lighthouse if layout changed significantly; check mobile 390px doesn’t overflow.

**Submit for review:** Helper/tests + UI screenshot + why you chose text/list over another chart.

---

## Module 8 — Projects, Kanban, tasks & task detail panel

**Architecture:** `ProjectPage` hosts Overview/Board/List/Calendar/Documents/Whiteboards/Mind maps/Activity/Settings tabs. `ProjectBoard` uses `@dnd-kit` (`DndContext`, `SortableContext`, keyboard sensor) plus an explicit accessible “Move to” menu; cards use a real title button with stretched hit area and sibling action controls. `TaskDetailPanel` edits title/description drafts, status/priority, assignees popover, labels, subtasks, attachments metadata, comments/mentions, history, duplicate/delete/undo, My Day.

**Important files:** `src/features/projects/{ProjectPage,ProjectBoard,ProjectCard,TaskListView}.tsx`, `src/features/tasks/{TaskDetailPanel,TaskFormModal}.tsx`, `src/components/shared/CommentsPanel.tsx`, `src/store/slices/taskSlice.ts`, `src/store/mutators.ts`, `src/lib/domain/tasks.ts`, `e2e/journeys.spec.ts` (test 2).

**Data flow:** UI actions call task slice actions (`createTask`, `updateTask`, `moveTask`, `toggleTaskComplete`, comments/subtasks) → mutators update task/history/notifications/activity → board/list/dashboard derive from tasks. Notification prefs are respected in `addNotification`.

**Why chosen:** `@dnd-kit` gives pointer + keyboard drag with small bundle; mirroring moves in a menu guarantees accessibility; URL task drawer (`?task=`) supports deep links.

**Exercise (M8):** Add a “Select all overdue tasks” filter preset (or filter chip) in `TaskListView` using existing `matchesTaskFilters`/helpers, with an empty-state message and count. Ensure the filter does not mutate tasks and resets cleanly when switching projects. Add a unit test for the filter behavior.

**How to test:** `npm test`; Playwright/board/list manually; keyboard navigate filter and verify focus/active states; check board/list still no console errors.

**Submit for review:** Diff + test + explanation of where filtering belongs (derived vs stored).

---

## Module 9 — Documents, Tiptap editor, autosave & export

**Architecture:** `DocumentEditorPage` owns debounced title (500 ms) and body (650 ms) autosave, store updates with `silent` flag, cleanup flush, synchronous localStorage exit journal, and export of latest draft to Markdown/JSON. `TiptapEditor` wraps `useEditor` with StarterKit/Table/List extensions, slash-command menu via `handleKeyDown`, toolbar, and link validation. `DocumentsPage` lists/searches/folders/favorites/templates.

**Important files:** `src/features/documents/{DocumentEditorPage,TiptapEditor,DocumentsPage,DocumentCreateModal}.tsx`, `src/lib/content/richText.ts`, `src/lib/export/workspaceBundle.ts`, `src/lib/persistence/localState.ts`, `src/store/slices/contentSlice.ts`, `e2e/phase2.spec.ts` (documents test).

**Data flow:** Tiptap `onUpdate` → `handleEditorChange` stores pending JSON/plainText in ref → debounce updates document in store → `RuntimeBridge` saves. Reload during editing: `pagehide` writes journal + flush → next mount compares revision/savedAt and replays if needed → marks saved. Export uses pending/ref values after flush.

**Why chosen:** Tiptap is a mature ProseMirror-based editor with structured JSON (safe rendering, predictable persistence), lazy-loaded to keep editor weight off `/`. Journal handles the async IndexedDB gap synchronously.

**Exercise (M9):** Add a “word goal” display in the document stats row: a small inline input or select for target words (e.g., 100/300/500, stored in component state only for the session) and a progress label (`195 / 300 words`) with an accessible `aria-live` update when crossing the goal. Do not persist new schema fields yet. Add/update a document editor test if feasible.

**How to test:** Type in editor, verify stats update; reload (session goal resets intentionally — explain why); `npx playwright test e2e/phase2.spec.ts -g "document title"`; typecheck.

**Submit for review:** Diff + explanation of draft/local vs persisted state boundary.

---

## Module 10 — Whiteboard engine

**Architecture:** `WhiteboardCanvas` is a custom DOM+SVG canvas with pointer capture, world/screen transforms, viewport zoom/pan, gestures (`pan/move/resize/rotate/shape/segment/pen/marquee`), rAF-throttled preview/draft state, snapping, inline text editing, and exposing `WhiteboardCanvasHandle`. `WhiteboardEditorPage` manages tool state, undo/redo stacks, selection, inspector, presence publishing, JSON/SVG/PNG exports/import validation. `board.ts` holds pure element helpers (`resolveSegment`, bounds, clone, `areBoardElementsEqual`).

**Important files:** `src/features/whiteboards/{WhiteboardCanvas,WhiteboardEditorPage,WhiteboardsPage,DemoCursors}.tsx`, `src/lib/domain/board.ts`, `src/lib/export/whiteboard.ts`, `src/features/whiteboards/types.ts`, `e2e/journeys.spec.ts` (test 3), `e2e/phase2.spec.ts`.

**Data flow:** Pointerdown creates gesture in ref → pointermove updates preview/draft via rAF → pointerup commits via `onCommit` → editor compares with `areBoardElementsEqual`, pushes undo snapshot (`structuredClone`), updates whiteboard store silently → RuntimeBridge saves/broadcasts; peer presence via provider. Export builds standalone SVG/PNG/JSON.

**Why chosen:** Custom canvas avoids heavy whiteboard SDK and gives full control over accessibility labels, export formats and presence; pure helpers make geometry testable; rAF avoids per-pixel React renders.

**Exercise (M10):** Add a small pure helper `countElementsByType(elements)` and use it in the whiteboard status bar/footer in place of the plain element count (`12 elements · 7 stickies · 2 text…` while keeping singular/plural accessible). Add unit tests for empty/mixed arrays. Optional stretch: add a keyboard shortcut `Ctrl/⌘+0` to reset zoom and document it in the toolbar hint.

**How to test:** `npm test`; `npx playwright test e2e/journeys.spec.ts -g "whiteboard"` and `e2e/phase2.spec.ts -g "whiteboard"`; visually verify footer on mobile.

**Submit for review:** Helper/tests + UI diff; for the stretch, keyboard event handling and editable-target guard.

---

## Module 11 — Mind maps with React Flow

**Architecture:** `MindMapEditorPage` wraps content in `ReactFlowProvider`, builds nodes/edges from `map` using `computeLayout`, registers a custom node component (`MindMapNodeCard`) showing text/description/child count and zoom-aware inline buttons (`useViewport` hides tiny controls below 0.76 zoom; inspector provides Add child/Collapse/Expand). Reparenting allows drag-handle connections but rejects cycles via descendant checks. Export supports PNG (`html-to-image`) and JSON.

**Important files:** `src/features/mindmaps/{MindMapEditorPage,MindMapsPage,MindMapCreateModal}.tsx`, `src/lib/domain/helpers.ts`, `src/data/mindmapTemplates.ts`, `src/store/slices/contentSlice.ts`, `src/store/worknestStore.test.ts`.

**Data flow:** `map.nodes/rootId` → `computeLayout` (x/y positions and visible IDs based on collapsed flags) → React Flow nodes/edges. User actions (`addMindMapNode`, `updateMindMapNode`, `deleteMindMapNode`, `reparentMindMapNode`, `resetMindMapLayout`) update store; selection inspector edits drafts. Cycle prevention is enforced in store action and covered by tests.

**Why chosen:** React Flow gives pan/zoom/edge routing/dragging; custom node content preserves brand/accessibility; layout is computed separately to keep store data lean.

**Exercise (M11):** Add a “node count badge” in the header showing `{visible} visible of {total} nodes` (if not already broken out) and add a pure test for visible count after collapsing a branch. Ensure collapsed counts stay correct after reparenting/deleting a branch.

**How to test:** `npm test`; manual collapse/expand/zoom on desktop and mobile; `npx playwright test e2e/responsive.spec.ts` (tablet checks), production smoke mind map reload test.

**Submit for review:** Diff + test + explanation of derived vs stored visibility.

---

## Module 12 — Calendar, My Day, Quick Capture, Focus & Habits

**Architecture:** `CalendarWorkspace` aggregates custom events, task deadlines, project deadlines and completed focus sessions into month/week/day/agenda views with filters and validated event form. `MyDayPage`/`Dashboard` pin tasks, reorder via drag, suggest urgent/due tasks. `QuickCaptureModal` uses rule-based `parseQuickTaskInput` (date/priority parsing) and creates real entities. `FocusPage` uses timestamp-based timer (`endsAt`) with `useNow` ticks + `RuntimeBridge` settlement; pause/resume/reset/finish and history/trend charts. `HabitsPage` tracks weekly schedules, streaks, 5-week history, pure helpers in `habits.ts`.

**Important files:** `src/features/calendar/CalendarWorkspace.tsx`, `src/features/productivity/{MyDayPage,QuickCaptureModal,FocusPage,HabitsPage}.tsx`, `src/lib/domain/{focus,habits,naturalLanguage,tasks}.ts`, `src/store/slices/productivitySlice.ts`, `src/store/slices/sessionSlice.ts` (timer), `e2e/journeys.spec.ts` (tests 6-7).

**Data flow:** Calendar items derived from `events` + task/project due dates + focusSessions → filters/date range → grid/agenda. Timer state in store + localStorage per user; running timer derives `remaining = ceil((endsAt-now)/1000)`; completion logs FocusSession + notification + break mode. Habit toggles update `habit.completions`; streaks/consistency derived. Quick capture string parsed locally.

**Why chosen:** Timestamp timer survives navigation/reload/background tab throttling; derived calendar avoids duplicate deadline records; rule-based parser is transparent and testable (no fake AI).

**Exercise (M12):** Add a small deterministic test for `parseQuickTaskInput` covering one new phrase pattern you design (e.g., `next friday 30m` or `!urgent`), implement it consistently in the parser, and add a subtle hint chip in Quick Capture/My Day listing supported syntax. Do not break existing parser tests.

**How to test:** `npx vitest run src/lib/domain/naturalLanguage.test.ts`; add your cases; manually use Quick Capture and verify due date/priority in task drawer and calendar.

**Submit for review:** Parser diff/tests + note about timezone edge cases and why parser stays rule-based.

---

## Module 13 — Search/Command Palette, templates & workspace bundles

**Architecture:** `CommandPalette` is lazy-mounted in `AppShell` (`useUiStore.commandMounted`), indexes actions/projects/tasks/documents/whiteboards/mind maps with Fuse.js, handles keyboard navigation/active descendant, and runs typed actions. Templates (`workspaceTemplates.ts`, `documentTemplates.ts`, etc.) are declarative builders used by Templates page and project/workspace creation (`appendTemplateProject`). Workspace export/import builds/validates a JSON bundle (`workspaceBundle.ts`, `parseWorkspaceBundle`) with fresh IDs via `importWorkspaceBundle`.

**Important files:** `src/features/search/CommandPalette.tsx`, `src/store/useUiStore.ts`, `src/components/layout/AppShell.tsx`, `src/features/templates/TemplatesPage.tsx`, `src/data/*Templates.ts`, `src/lib/export/workspaceBundle.ts`, `src/lib/validation/schemas.ts`, `src/store/slices/workspaceSlice.ts`, `src/store/mutators.ts`, `e2e/reliability.spec.ts` (export/import test).

**Data flow:** Store data → `useMemo` CommandItems → Fuse index search with debounced query → grouped visible items → `Enter`/click runs navigate/store/open actions. Template creation builds real project/tasks/doc/board/map/events atomically. Import reads file text → JSON/Zod validation → ID remap → store append + active workspace route.

**Why chosen:** Fuse provides tolerant local search without backend; lazy import removes it from entry; declarative templates keep sample content rich while creation logic reuses mutators; strict validation prevents corrupt bundles touching state.

**Exercise (M13):** Add a command palette action “Export active workspace JSON” that triggers the same export logic used in Settings (extract a small reusable helper if needed, call `downloadTextFile`), and ensure the palette closes after running. Add a Playwright test that searches for it and observes the download event.

**How to test:** `npx playwright test e2e/journeys.spec.ts -g "command palette"` and add your test; verify download filename/JSON workspace name; `npm run build` to ensure lazy chunk still separated.

**Submit for review:** Diff + test + note on avoiding duplicate export logic.

---

## Module 14 — Notifications & preferences

**Architecture:** `mutators.ts` creates notifications (`addNotification`) only after resolving recipient preferences → category keys (`assignments`, `mentions`, `comments`, `deadlines`); browser push is opt-in and best-effort via `lib/notifications/browser.ts`. `NotificationsDrawer` shows unread counts, filters (All/Unread/Mentions via `SegmentedControl`), mark read/all read, clear, settings link. Deadline notifications are refreshed in `productivitySlice.refreshDeadlineNotifications()`. Toast feedback uses Sonner.

**Important files:** `src/store/mutators.ts`, `src/store/slices/productivitySlice.ts`, `src/store/slices/taskSlice.ts`, `src/store/slices/sessionSlice.ts`, `src/features/notifications/NotificationsDrawer.tsx`, `src/lib/notifications/browser.ts`, `src/features/settings/SettingsPage.tsx`, `src/store/worknestStore.test.ts`.

**Data flow:** Task/comment/focus action → `addNotification(draft, input)` → per-user preference check → dedupeKey check → notification inserted at front (capped) → optional browser notification when current user + preference on. UI reads notifications for current user; filters derived; mark/clear actions mutate store.

**Why chosen:** Centralising notification creation prevents every feature from re-implementing prefs/dedupe; preferences stored per profile; no push backend claimed.

**Exercise (M14):** Add a unit test for `dedupeKey` behavior: same recipient/type/dedupeKey returns null the second time; different recipient is allowed. Then add a small “Notifications muted for this type” note in the Notifications drawer when the current user disabled all categories (derived from preferences) without changing stored notifications. Test both.

**How to test:** `npm test`; manually toggle preferences in Settings → Notifications and create a matching task/comment; confirm new notification not created while older ones remain.

**Submit for review:** Test + UI diff; explain why existing notifications should not be deleted on preference change.

---

## Module 15 — PWA, service worker, deployment & release verification

**Architecture:** `public/sw.js` shell cache + runtime caching; `vite.config.ts` `stampServiceWorker` post-build plugin computes deterministic build id and pre-cache list (index JS/CSS + `db-*.js`) into `dist/sw.js`; install pre-caches shell, activate removes old `worknest-shell-*` caches and claims clients; navigation network-first with cached `/index.html` fallback; static cache-first with background update. `index.html` carries metadata/OG/twitter PNG; manifest/icons; `vercel.json` + `netlify.toml`/`_redirects` configure deployment. Scripts: `verify:deploy-config`, `verify:sw-update`, `audit:bundle`, `audit:a11y`, Lighthouse, production smoke.

**Important files:** `public/sw.js`, `vite.config.ts`, `index.html`, `public/manifest.webmanifest`, `public/robots.txt`, `vercel.json`, `netlify.toml`, `public/_redirects`, `scripts/{verify-deploy-config,verify-sw-update,analyze-bundle,axe-audit,generate-brand-assets}.mjs`, `e2e/{phase2,reliability,production-smoke}.spec.ts`, `.github/workflows/ci.yml`.

**Data flow:** Build emits hashed assets + static public files → stamp plugin writes build id/precache into `dist/sw.js` → browser registers SW in production → install caches shell/assets → activate replaces old caches → navigation/asset requests served/fallback. Deploy reads `dist/` with rewrites/headers.

**Why chosen:** Versioned cache prevents stale-asset limbo across releases; precache entry+DB chunk supports offline welcome after update; deployment configs are explicit files, no backend secrets.

**Exercise (M15):** Extend `scripts/verify-deploy-config.mjs` (or write a new small check) to assert every `og:*` and `twitter:*` URL-like meta value in `dist/index.html` starts with `https://` **only when** a new `--require-absolute-og` flag is passed (so local builds still pass), and document the command in `docs/DEPLOYMENT.md`. Run it both ways. Do not hardcode a fake domain.

**How to test:** `npm run build && npm run verify:deploy-config`; `node scripts/verify-deploy-config.mjs --require-absolute-og` should fail locally with a clear message until a real domain is set; `npm run verify:sw-update` still passes.

**Submit for review:** Script diff, both command outputs, and note on why absolute OG URLs need the real origin.

---

## Module 16 — Accessibility, performance & testing capstone

**Architecture:** Accessibility is built into tokens/components: contrast-validated CSS variables in `index.css`, semantic landmarks/headings, Radix focus trapping, `sr-only` labels, keyboard shortcuts/ESC handling, `prefers-reduced-motion`. Performance uses route-level lazy loading, dynamic Dexie chunk, lazy command palette, font-display optional, rAF whiteboard previews, structural equality. Tests: Vitest domain/store/component, Playwright journeys/reliability/accessibility/production smoke, axe audit script, Lighthouse JSON artifacts, bundle analyzer.

**Important files:** `src/index.css`, `src/components/ui/*`, `e2e/{accessibility,responsive,journeys,phase2,reliability,production-smoke}.spec.ts`, `scripts/{axe-audit,analyze-bundle}.mjs`, `vitest.config.ts`, `playwright.config.ts`, `docs/phase-3/*`, `docs/phase-2/*`.

**Data flow:** user interaction → accessible semantic controls → store → render; tests inspect roles/labels and assert behaviors; audit scripts boot preview and inject axe/Lighthouse/bundle measurement.

**Why chosen:** Accessibility is correctness, not a layer; measurements are saved artifacts and reproducible scripts; CI runs typecheck/lint/unit/E2E/build/deploy-config checks.

**Exercise (M16 capstone):** Pick one remaining advisory lint category (e.g., `Date.now()` purity in `ProjectCard` or `useNow` sync effect) and improve it **behind a passing test**: write a failing test first (unit/component or Playwright) that demonstrates the behavior you want (e.g., overdue badge updates when time advances), make the smallest change, and verify all checks (`npm run check`, relevant E2E, axe if UI changed). Write a 1-page decision note: risk, fix, trade-off, evidence.

**How to test:** Show red→green test output, `npm run check`, `npx playwright test` (or targeted specs), and before/after evidence.

**Submit for review:** Failing test first, diff, command outputs, decision note. I will review whether the risk was real, the test fails for the right reason, and whether the change stayed minimal.

---

## Submission & review protocol

When you finish an exercise, submit:

1. Branch name and `git diff --stat` (plus the relevant diff or PR link).
2. Which files you changed and why.
3. Test commands run + real output (including failures you fixed).
4. Manual/browser checks performed (desktop + mobile if UI).
5. Answers to: *What was the smallest change? What trade-off did you accept? What would you test next?*
6. Any part you are unsure about — ask for a hint, not a full solution.

I will review in this order: **correctness → state/data boundaries → accessibility → tests → simplicity/maintainability → performance**, then give concrete feedback and ask follow-up questions instead of rewriting your solution.

## Ground rules

- Attempt first; do not request complete solutions.
- Prefer existing patterns/utilities over new dependencies.
- One focused change per exercise; no unrelated refactors.
- Never weaken validation, accessibility, persistence or tests to make something “work”.
- Run real tests and record real results; if something is unverified, say so.

# WorkNest Interview Preparation Guide

This guide is grounded in the actual WorkNest repository (React 19 + TypeScript + Vite 8 SPA). Use each question to practise explaining a decision, the trade-off, and where it lives in the code. Answers are intentionally concise; expand with your own experience while practising.

Quick repository facts:

- Branch architecture: route-level lazy pages, `RuntimeBridge` side-effect layer, five Zustand/Immer store slices, pure domain helpers in `src/lib/domain/`, Dexie/IndexedDB persistence + Zod validation, local `BroadcastChannel` collaboration.
- Phase 3 measured entry bundle: **900.4 kB raw / 266.2 kB gzip** (down from 1,125.8 kB / 343.2 kB in Phase 1). The on-demand Dexie/IndexedDB chunk is 97.0 kB raw / 30.6 kB gzip.
- Quality evidence: 58 Vitest unit/component tests (9 files), 25 Playwright E2E tests, axe-core 0 violations across 25 views, Lighthouse mobile 99 / desktop 100 (Performance); Accessibility, Best Practices and SEO 100 on both.

---

## Part A — 30 React Interview Questions

1. **Why did you choose a single-page React app with Vite?**
   WorkNest is a local-first workspace with no server rendering requirement. Vite gives fast dev HMR, native ESM, and deterministic hashed production assets. The app shell is static (`index.html`), `src/main.tsx` mounts React 19 in `StrictMode`, and `src/App.tsx` owns routing and providers. Deployment is plain static hosting (`dist/`), which keeps the frontend-only scope honest.

2. **How is routing structured in `App.tsx`?**
   `BrowserRouter` + `Routes` define `/`, `/app` (guarded by `RequireSession`), an `AppShell` layout route, and lazy page routes for Dashboard, Projects, Documents, Whiteboards, Mind maps, Calendar, Focus, Habits, Templates, Workspaces, Activity, Settings and About. `/app` child routes render inside `AppShell`'s `<Suspense fallback={<PageSkeleton />}><Outlet /></Suspense>`. Unknown paths redirect inside `/app` or render `NotFoundPage`.

3. **Why are pages lazy-loaded, and which components are *not* lazy?**
   `React.lazy(() => import(...))` in `src/App.tsx` keeps heavy libraries (Tiptap, React Flow, Recharts, Recharts' d3 modules) out of the initial entry. `WelcomePage` and `NotFoundPage` are eager because `/` is the first route. `CommandPalette` is lazily imported inside `AppShell` after first open (tracked with `useUiStore.commandMounted`) so Fuse.js is deferred. A lazy `AppShell` experiment was measured and rejected because it fragmented 91 chunks and increased total gzip by ~15 kB.

4. **What does `RequireSession` protect?**
   It subscribes to `hydrated` and `currentUserId`. While `hydrated` is false it renders a skeleton labelled "Opening your local workspace…"; if there is no `currentUserId` it returns `<Navigate to="/" replace />`; otherwise it renders `<Outlet />`. It is a client-side demo guard, not security authentication.

5. **How does the error boundary work?**
   `src/components/shared/AppErrorBoundary.tsx` is a class component wrapping the app in `App.tsx`. It implements `getDerivedStateFromError` and `componentDidCatch`, logs a bounded component stack (without user data), and renders a recovery card with **Reload WorkNest** and **Back to welcome** actions. React error boundaries require class components or framework equivalents.

6. **Why use Zustand with Immer instead of Context + useReducer?**
   Domain data is large and written from many features. `create<WorkNestStore>()(immer((...args) => ({ ...createSessionSlice(...args), ... })))` in `src/store/worknestStore.ts` composes five slices. Components subscribe via narrow selectors (e.g., `useWorkNestStore((state) => state.data.tasks)`), avoiding whole-store Context re-renders. Immer lets mutators write readable `state.data.tasks.push(...)` updates while producing immutable snapshots needed for change detection, undo/redo and BroadcastChannel publishing.

7. **How is "single source of truth" enforced?**
   `AppData` in `src/types/domain.ts` is the only persisted domain graph: users, workspaces, projects, tasks, documents, whiteboards, mindMaps, notifications, activities, events, habits, focusSessions, captures. Slices mutate that graph; views derive metrics with pure helpers (`calculateProjectProgress`, `getWorkspaceStats`, `getMyDayTasks`, `getUpcomingDeadlines`, `getFocusTrend`, etc.) rather than storing duplicates. Ephemeral UI state is separate in `src/store/useUiStore.ts`.

8. **How do custom hooks keep components readable?**
   `src/hooks/useWorkspaceData.ts` provides selector + `useMemo` hooks (`useCurrentUser`, `useActiveWorkspace`, `useUserMap`, `useWorkspaceProjects`, `usePreferences`). `useNow(intervalMs, active)` centralises timer ticking, `useDebouncedValue` debounces search input, and `RuntimeBridge` encapsulates all app-wide side effects. Components focus on rendering and user events.

9. **Where do you use `useMemo` and why?**
   Derived arrays/maps are memoised when identity matters for effects or expensive filtering: e.g., `useUserMap` builds a `Map` from users, `useWorkspaceProjects` filters projects, `MindMapEditorPage` memoises `computeLayout(map)`, and `WhiteboardCanvas` memoises selection bounds and peer selections. Overusing `useMemo` for trivial primitives is avoided.

10. **Where do you use `useCallback`?**
    For handlers passed to memoised children, effect dependencies, or gesture refs. Examples: `persistTitle`/`persistPending`/`flushAll` in `DocumentEditorPage` (stable callbacks so cleanup/exit effects don't resubscribe on every render), `commitElements` in `WhiteboardEditorPage`, and pointer/cursor handlers in `WhiteboardCanvas`.

11. **How is the rich-text document editor integrated?**
    `TiptapEditor` (`src/features/documents/TiptapEditor.tsx`) uses `useEditor` from `@tiptap/react` with `immediatelyRender: false`, StarterKit and extensions for tables/tasks/lists. Editor updates call `onChangeRef.current(editor.getJSON(), editor.getText())`. The parent (`DocumentEditorPage`) debounces body persistence (650 ms) and title persistence (500 ms), flushes on unmount, and writes a synchronous localStorage journal on `pagehide`/`visibilitychange`.

12. **Why does the document editor use refs for drafts and timers?**
    Timers, pending JSON, and the latest title need to be read from cleanup/pagehide callbacks without causing re-renders or stale closures. `pendingRef`, `saveTimerRef`, `titleTimerRef`, `titleDraftRef`, `savedTitleRef` hold latest values; React state holds what the UI renders. The exit effect writes the journal from refs before flushing to the store.

13. **How do you prevent data loss when a user reloads during editing?**
    Three layers: (1) debounced autosave updates the Zustand store; (2) unmount flush on SPA navigation; (3) on `pagehide`/visibility hidden, `DocumentEditorPage` writes a synchronous `worknest.document-draft.v1.<docId>` journal with title/body/base revision, flushes the store, and asks the dynamic persistence module to save. On next mount, the journal is replayed only if the persisted document is not newer (compared via timestamps/revision), then removed. Phase 2/3 E2E tests type then immediately reload and confirm the text survives.

14. **How does `RuntimeBridge` fit into React's lifecycle?**
    It renders `null` and owns effects: hydrate on mount, connect collaboration transport once, subscribe to store changes for persistence/broadcast, publish base presence every 4 s, settle elapsed focus timers every 500 ms, and react to system theme changes via `matchMedia`. Effects return cleanup functions to disconnect the provider, clear timers and remove listeners.

15. **Why does `RuntimeBridge` use `useRef` for `remoteDataRef` and `unbroadcastLocalRef`?**
    These values are bookkeeping flags, not render inputs. `remoteDataRef` marks snapshots arriving from another tab so saving them locally does not re-broadcast and create an echo loop. `unbroadcastLocalRef` temporarily holds a local snapshot during the 90 ms broadcast coalescing window so a conflicting remote snapshot can preserve it as a `conflict:<timestamp>` copy.

16. **How are Radix primitives wrapped?**
    `src/components/ui/` wraps Radix Dialog, Dropdown Menu, Popover, Select, Tooltip, Switch, Checkbox and Tabs into product-styled components (`Modal`, `ConfirmDialog`, `SimpleSelect`, `DropdownMenu*`, etc.). Wrappers preserve Radix focus trapping/ARIA and centralise WorkNest tokens and classes. A `TooltipProvider` sits near the root in `App.tsx`.

17. **How does the Kanban board avoid nested interactive elements?**
    Initially a card was a `div role="button"` containing action buttons, which fails accessibility (`nested-interactive`). Phase 2 changed the title to a real `<button aria-label="Open task: …">` with an `after:absolute after:inset-0` stretched hit area, while the drag handle, actions menu and delete menu are sibling controls outside that button. Automated axe checks now pass.

18. **How does drag-and-drop work with accessibility?**
    `ProjectBoard` uses `@dnd-kit/core` + `@dnd-kit/sortable` with a keyboard sensor and drag overlay. Because drag-only interactions are hard for keyboard/switch users, every task also exposes an explicit "Move to" menu action that calls the same `moveTask` store action.

19. **Why is the command palette lazily mounted?**
    Fuse.js + the palette index only matter after the user presses `Ctrl/⌘+K`. `App.tsx` lazy-imports `CommandPalette`; `useUiStore.commandMounted` becomes true on first `openCommand`/`setCommandOpen(true)` and stays true so closing animations still work. This removed Fuse.js from the initial entry.

20. **How does command palette keyboard navigation work?**
    `CommandPalette` keeps `query`, `activeIndex`, `visibleItems` (flattened groups), and renders `role="listbox"` / `role="option"` with `aria-activedescendant`. `onKeyDown` handles ArrowUp/ArrowDown, Enter, Escape and Tab; active option is scrolled into view via a ref. A flat index map replaces a mutated counter so rendering stays pure (fixing a React Compiler immutability warning).

21. **How does the whiteboard handle pointer interactions in React?**
    A single container listens to `onPointerDown/Move/Up/Cancel/Leave`; `setPointerCapture` keeps drags alive outside the canvas. `toWorld(clientX, clientY)` converts screen coords using viewport ref (pan/zoom). A discriminated `gestureRef` describes pan/move/resize/rotate/shape/segment/pen/marquee, and commits call `onCommit(nextElements, { label })`. Preview/draft state updates are throttled with `requestAnimationFrame` to avoid one React render per pointer event.

22. **Why use refs like `elementsRef`/`selectedIdsRef` in `WhiteboardCanvas`?**
    Pointer handlers and `finishGesture` need the latest elements/selection/viewport synchronously, including values updated between renders. Reading them from refs avoids stale closures and avoids re-subscribing window listeners on every change. Modifier/tool refs similarly drive keyboard shortcuts.

23. **How does the mind map integrate React Flow?**
    `MindMapEditorPage` wraps content in `ReactFlowProvider`, computes nodes/edges from `map` and `computeLayout(map)`, and registers a custom `mindMap` node type (`MindMapNodeCard`). Node controls call store actions via data callbacks; dragging stops update node positions; connecting handles calls `reparentMindMapNode`, which rejects cycles. `useViewport()` hides the small inline node buttons below 0.76 zoom and larger inspector actions remain available.

24. **How are controlled forms handled in `TaskDetailPanel`?**
    Title/description are local drafts seeded from the selected task, committed on blur/Enter; labels/subtasks are separate drafts. A `useEffect` keyed by `taskId` resets drafts when a different task is selected, reading the latest task from the store so the effect does not need stale `task` object dependencies. Trade-off: an external edit to the same open task does not overwrite the in-progress draft until reopened.

25. **How do you handle events fired outside React (BroadcastChannel, timers, pagehide)?**
    `RuntimeBridge` callbacks call `useWorkNestStore.getState()` for fresh state/actions, or use refs (`navigateRef.current` in the conflict toast action) to avoid stale closures. Store subscriptions are unsubscribed in effect cleanup. Sonner's `toast` API is imperative and safe to call from these callbacks.

26. **How is `useNow` used for live timers?**
    `useNow(1000, timer.isRunning)` ticks once per second and returns a timestamp; `FocusPage` and `Topbar` derive remaining seconds from `timer.endsAt` via `getRemainingSeconds(timer, now)`. The timer is timestamp-based rather than decrementing per render, so background tabs/throttled timers do not drift; `RuntimeBridge` settles completion every 500 ms.

27. **What is the issue with "latest ref" writes during render?**
    Oxlint/React Compiler flags patterns like `onChangeRef.current = onChange` in `TiptapEditor` and callback refs in `WhiteboardCanvas` (13 advisory `react(refs)` warnings). They are intentional "latest callback" patterns for long-lived imperative APIs, but React docs recommend updating refs in effects. The trade-off is refactoring every handler to an effect with no user-visible bug today; it is documented as compiler advisory debt rather than hidden.

28. **Why do purity warnings (`Date.now()` in render) matter?**
    Dashboard, Habits, MyDay, Calendar and ProjectCard call `new Date()`/`Date.now()` while rendering to compute overdue/upcoming labels and date ranges. It works because store changes trigger re-renders, but time can drift between renders (e.g., an overdue badge not updating exactly at midnight until another render). A future refinement is passing `now` from a ticker or deriving inside `useMemo` keyed by a timer tick; warnings are classified as low-severity correctness/maintainability.

29. **How do you use React 19's `lazy` + `Suspense` fallbacks well?**
    `AppShell` has a content-shaped `PageSkeleton` inside `<Suspense>` around `<Outlet />`; `RequireSession` has a full-screen hydration skeleton; `MyDayPage` has a small route-specific fallback; `App.tsx` wraps lazy `AppShell` fallback only in the rejected experiment. Good fallbacks match final layout to avoid layout shift, and lazy boundaries live above heavy route components.

30. **How would you test a React component in this repo?**
    Use Vitest + React Testing Library (`src/tests/components.test.tsx`). Tests set store state explicitly with `useWorkNestStore.setState(...)`, render the component, drive it with `@testing-library/user-event` (e.g., TaskFormModal validation and creation), assert accessible roles/labels, and clean up via `afterEach(cleanup)` in `src/tests/setup.ts`. `jsdom` tests also polyfill `matchMedia`, `ResizeObserver` and pointer-capture methods.

---

## Part B — 20 TypeScript Questions

1. **What strict flags are enabled?** `tsconfig.app.json` enables `strict`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, `moduleResolution: "bundler"`, `target: "ES2023"`, `jsx: "react-jsx"`, and no emit (`noEmit`). `npm run typecheck` runs `tsc -b`; `npm run build` type-checks first.

2. **Why use `import type` throughout?** `verbatimModuleSyntax` requires type-only imports to be explicit (`import type { AppData } from '@/types/domain'`). This avoids runtime imports of erased types, keeps bundles lean, and matches modern bundler/isolated-module expectations.

3. **How is the domain modeled?** `src/types/domain.ts` defines discriminated/union types (`Priority`, `TaskStatus`, `ProjectStatus`, `NotificationType`, `NotificationPreferences`, `FocusTimerState`, `BoardElement`, `BoardElementType`, etc.) and interfaces (`Task`, `Document`, `Whiteboard`, `MindMap`, `AppData`). Components and helpers share these types rather than ad-hoc `any`.

4. **What is a discriminated union in the board model?** `BoardElement.type` distinguishes sticky/text/shape/arrow/line/pen/connector-like elements; fields such as `points`, `fromId`, `toId`, `rotation`, `fill`, `stroke` are optional depending on type. Rendering/gesture code branches on `element.type`, and helpers like `createSticky`/`createShape`/`createSegment`/`createPen` construct correctly-shaped values.

5. **Where do you use generics?** `Map<string, User>`, Zustand slice creators (`StoreSlice<T>`), `SimpleSelect<T extends string>` (options typed), `createContentSlice` helpers, React Flow `Node<MindMapNodeData, 'mindMap'>`, and test/helper functions like `groupTasks<T extends Task>` preserve concrete types.

6. **How is `Partial<Pick<...>>` used for patches?** `DocumentPatch = Partial<Pick<Document, 'title' | 'content' | 'plainText' | 'folder' | 'projectId' | 'isFavorite'>>` (contentSlice). Update actions accept only patchable fields, are optional, and the reducer checks `patch.x !== undefined`. This documents intent and prevents accidental changes to immutable fields like `id`.

7. **How do TypeScript enums differ here — why not use `enum`?** The codebase uses string-literal unions (e.g., `TaskStatus = 'backlog' | 'todo' | ...`) with `Record<TaskStatus, ...>` metadata maps (`TASK_STATUS_META`). They serialize cleanly to JSON/IndexedDB, support exhaustiveness checks, and produce no runtime enum object.

8. **How do you iterate typed literal objects safely?** Patterns like `(Object.keys(VIEW_LABELS) as CalendarView[])`, `TASK_STATUS_ORDER` typed arrays, and `Record<TaskStatus, ...>` ensure labels/order stay type-checked. Prefer typed constant arrays over casting whenever order matters.

9. **Why `unknown` instead of `any` at boundaries?** Parsed JSON, IndexedDB records, BroadcastChannel messages and file text are untrusted: `loadStoredAppData` reads `record.data: unknown` then validates with `parseAppData` (Zod); workspace/whiteboard imports use `safeParse`; imported errors are narrowed with `instanceof` (`describeStorageError`). TypeScript types are erased at runtime, so schema validation is required.

10. **How do you type event handlers?** React handlers use inferred event types or explicit `React.ChangeEvent<HTMLInputElement>`, `KeyboardEvent<HTMLInputElement>`, `FormEvent`; pointer handlers use `ReactPointerEvent<HTMLDivElement>`; drag callbacks use `OnNodeDrag<MindMapFlowNode>` from React Flow. `WhiteboardCanvas` exposes `WhiteboardCanvasHandle` via `forwardRef`/`useImperativeHandle` so the editor can call `zoomIn()`, `fitToScreen()`, `resetZoom()`.

11. **Why `useRef<number | null>(null)` for timers?** DOM timers return `number` in browsers; `null` represents "no timer". Cleanup functions check `!== null` before `clearTimeout`/`clearInterval`. Avoids `undefined` ambiguity and works with strict null checks.

12. **How does `satisfies`/type inference appear?** `DEFAULT_PREFERENCES: UserPreferences = { ... }`, `NODE_TYPES` / `FOCUS_MODE_META` maps are typed against domain unions; `as const` is used for constants (e.g., `TASK_STATUS_ORDER`). Prefer annotations on exported values (`DEFAULT_PREFERENCES: UserPreferences`) so callers get stable shape.

13. **How are React component props typed?** Inline object types (`function DocumentEditor({ document }: { document: Document })`), `ComponentProps<typeof TabsPrimitive.Content>` for UI wrappers, `ReactNode` for slots, and `NodeProps<MindMapFlowNode>` for React Flow nodes. Extending Radix props keeps native/ARIA attributes available.

14. **What is the type-safety benefit of Zod schemas?** `schemas.ts` defines runtime schemas (app data, preferences, workspace bundle, whiteboard import) and parses to typed results. `parseAppData` returns `{ success, data?, error? }`; persisted/imported data cannot be cast blindly. Trade-off: Zod (~88 kB raw) stays in the entry because preferences/storage/import validation is core; moving it async is a documented future optimization.

15. **How is `verbatimModuleSyntax` visible in imports?** Example: `import type { JSONContent } from '@tiptap/core'` in `DocumentEditorPage`; `import { createSeedData }` for runtime values. Mixing runtime and type imports can be done with inline `type` markers (`import { x, type Foo } from '...'`). This catches accidental runtime dependence on types.

16. **What does `override` keyword enforce?** `AppErrorBoundary` uses `override state`, `override componentDidCatch`, `override render`; `noImplicitOverride` requires `override` when implementing inherited members, catching typos in lifecycle overrides.

17. **How do you narrow nullable values?** Optional chaining + explicit checks: `const task = tasks.find(...) ?? null`, `if (!task) return`, `const workspace = ...; if (!workspace) return`, filters often use type predicates: `.filter((user): user is NonNullable<typeof user> => Boolean(user))`. This lets downstream code use narrowed non-null types without `!` (non-null assertions are rare).

18. **Why avoid non-null assertions?** A few tests/seed code use `!` where invariants are guaranteed, but production paths prefer guards and fallback values. E.g., `dbClient` returns `typeof PersistenceDb | null` for sync access; callers branch and fallback to async load rather than asserting module already loaded.

19. **How does TypeScript support React Flow node data?** `type MindMapNodeData = { node: MindMapNode; isRoot: boolean; childCount: number; hiddenChildCount: number; onAddChild: ... }`, `type MindMapFlowNode = Node<MindMapNodeData, 'mindMap'>`, and `NodeProps<MindMapFlowNode>` in `MindMapNodeCard`; `NODE_TYPES` maps `mindMap` to that component.

20. **What type pitfalls exist in refs and third-party state?** `useRef<T>(initial)` returns mutable ref; `RefObject<T | null>` from `useRef<HTMLDivElement>(null)` is passed to components expecting `React.RefObject<HTMLDivElement | null>`. Tiptap/React Flow APIs have deeply generic types; wrappers isolate inference and keep feature code readable.

---

## Part C — 15 Browser API & Storage Questions

1. **How does IndexedDB storage work in WorkNest?** `src/lib/persistence/db.ts` creates a Dexie database `worknest-db`, version 1, table `snapshots` keyed by `key` (extra index `updatedAt`). Primary app state is stored under key `primary` with `{ schemaVersion, updatedAt, data }`. Recovery/conflict copies use prefix keys. `dbClient.ts` dynamically imports this module after initial paint to keep Dexie out of the entry.

2. **Why IndexedDB instead of localStorage for app data?** IndexedDB is asynchronous, has much larger quota, stores structured objects without JSON stringification on every write, and supports multiple records (primary + recovery/conflict copies). localStorage is synchronous and small (5 MB class), so it is reserved for session, appearance, per-user preferences, focus timer and the document exit journal.

3. **Which localStorage keys exist?** `worknest.session.v1`, `worknest.appearance.v1`, `worknest.preferences.v1.<userId>`, `worknest.timer.v1.<userId>`, and `worknest.document-draft.v1.<docId>` (`src/lib/persistence/localState.ts`). All reads/writes are wrapped in try/catch so private mode/quota denial degrades to in-memory defaults.

4. **What happens if IndexedDB contains invalid data?** `loadStoredAppData` validates `record.data` with Zod `parseAppData`. On failure it writes a copy under `recovery:<timestamp>` (raw data preserved), returns `data: null` and a `recoveryNote`; hydration then seeds sample data and surfaces the note in Settings → Data & privacy. Recovery copies can be downloaded/deleted there.

5. **What happens if IndexedDB throws (blocked/disabled/quota)?** Hydration catches the error, seeds data in memory, sets `storageStatus: 'error'` and `storageError`; the app remains usable in-memory and `AppShell` shows an alert banner "Changes are not saving to this browser". Save errors go through `setPersistenceState('error', …)`; quota errors get a specific message from `describeStorageError`.

6. **How are conflict copies created?** `RuntimeBridge` keeps the latest local snapshot in `unbroadcastLocalRef` until its 90 ms broadcast timer fires. If a validated remote snapshot arrives first, it cancels the timer, calls `saveConflictCopy(overwrittenLocal)` (bounded to 5 `conflict:<timestamp>` records), shows a toast, then applies the remote snapshot. This is best-effort preservation, not a merge.

7. **How do BroadcastChannel messages flow?** `LocalBroadcastProvider` connects to channel `worknest.collab.v1:primary`. Message kinds: `hello` (announce), `presence` (peer/cursor/selection, with `to`), `leave`, `request-snapshot`, `snapshot`. A new tab's `hello` gets a presence response from a tab that has presence; the new tab then requests one snapshot from that peer. Snapshots are validated with `parseAppData` in `RuntimeBridge` before applying.

8. **How is BroadcastChannel disconnection handled?** Three ways: (1) `disconnect()` posts `leave` and closes the channel; (2) `RuntimeBridge` listens to non-bfcache `pagehide` and calls `provider.disconnect()` so closing/reloading a tab removes presence immediately (Phase 3); (3) heartbeats expire peers after 14 s (`PEER_TTL_MS`) via the 4 s interval in `tick()`. If `BroadcastChannel` is undefined, status becomes `local-only` and Settings shows "Local only (unsupported browser)".

9. **Why validate BroadcastChannel snapshots?** Any same-origin script or stale tab could post malformed data; `RuntimeBridge.onSnapshot` runs `parseAppData(raw)` and ignores failures. Zod protects the in-memory store from corrupt shape/type values, just like IndexedDB reads.

10. **How is `pagehide` used?** In `RuntimeBridge` it triggers a best-effort IndexedDB save for dirty state (using the already-loaded module if available) and disconnects collaboration if the page is not entering bfcache (`event.persisted === false`). In `DocumentEditorPage` it writes the synchronous localStorage draft journal, flushes pending store updates, and asks persistence to save. `visibilitychange` to hidden mirrors the flush.

11. **What is `structuredClone` used for?** Undo/redo stacks in `WhiteboardEditorPage` store deep clones of element arrays (`structuredClone(current)`), and seed data uses it for template/session copies. It handles nested objects/arrays natively without JSON limitations. (In tests, fake BroadcastChannel uses it to mimic structured-clone message delivery.)

12. **How do you manage the focus timer across navigation/reloads?** Timer state (`endsAt`, `remainingSeconds`, `isRunning`, `mode`, `sessionStartedAt`, `linkedTaskId`) is persisted in localStorage per user via `saveTimer`. While running, remaining time is derived from `endsAt - now`; `RuntimeBridge` checks completion every 500 ms and completes the session even after navigation/reload. Pausing stores remaining seconds; `useNow` drives the UI.

13. **What browser APIs power exports?** `Blob` + `URL.createObjectURL` + a temporary `<a download>` click in `downloadTextFile`; whiteboard SVG is generated as a string and rasterised to PNG via an `Image` + `<canvas>` (and mind map PNG uses `html-to-image`). File imports use `<input type="file">` + `file.text()`/`FileReader` and schema validation before applying.

14. **How are icons/installability handled?** `public/manifest.webmanifest` defines name, theme colors, `display: standalone`, icons (192/512 PNG + maskable + SVG) and scope. `public/sw.js` is a service worker registered in `src/main.tsx` only in production (`import.meta.env.PROD`), with `skipWaiting`/`clients.claim`. `apple-touch-icon.png` and favicon are linked in `index.html`.

15. **How does `matchMedia` affect theming?** `src/main.tsx` theme boot script reads saved appearance before first paint; `applyAppearanceToDocument` resolves `system` using `window.matchMedia('(prefers-color-scheme: dark)')` and writes `data-theme`/`data-accent`/`data-density` on `<html>`. `RuntimeBridge` listens for system theme changes when preference is `system`. CSS variables in `src/index.css` drive colors; reduced-motion media query shortens animations.

---

## Part D — 15 Software Architecture Questions

1. **Give the 30-second architecture overview.**
   UI routes (lazy pages) → feature components → Zustand store slices (Immer) → `RuntimeBridge` side-effect layer → IndexedDB via Dexie, localStorage local state, BroadcastChannel collaboration. Pure domain helpers compute derived data; Zod validates persisted and imported data. Build is Vite static SPA; PWA service worker handles offline shell.

2. **Why separate views from domain logic?** Functions in `src/lib/domain/` (`tasks.ts`, `focus.ts`, `habits.ts`, `analytics.ts`, `board.ts`, `naturalLanguage.ts`) are pure/testable and reused by dashboard, calendar, My Day, project stats and tests. Components stay declarative and bugs can be reproduced without rendering React.

3. **Why slices instead of one giant store file?** `sessionSlice`, `workspaceSlice`, `taskSlice`, `contentSlice`, `productivitySlice` separate responsibilities while sharing the same `WorkNestStore` type and mutators (`recordActivity`, `addNotification`, `appendTemplateProject`). It keeps files navigable and cross-slice concerns explicit.

4. **Why is persistence outside React components?** Only `RuntimeBridge` subscribes to the store for saving/broadcasting, so opening a modal or editing a draft doesn't trigger persistence side effects; domain changes save immediately with generation tracking to avoid stale save status. It also centralises `pagehide`/visibility handling and tab sync.

5. **How do you handle data integrity across tabs?** Local changes broadcast after 90 ms coalescing; receiving tab validates with Zod, cancels its pending broadcast timer, preserves overwritten unbroadcasted snapshot as conflict copy, marks remote snapshot so applying it doesn't rebroadcast, and saves locally. Last-write-wins remains the sync semantics; conflict copies are a safety net, not merge.

6. **What is the collaboration provider abstraction?** `CollaborationProvider` / `CollaborationHandlers` interfaces in `src/lib/collaboration/provider.ts` define `connect`, `disconnect`, `publishSnapshot`, `publishPresence`, `requestSnapshot`, status, plus future remote config types. `LocalBroadcastProvider` implements it today; a WebSocket/Yjs provider could replace it without rewriting UI.

7. **Why not add a backend?** Scope and honesty: WorkNest is a frontend engineering portfolio focused on local-first UX, state modeling, accessibility and testing. No fake auth or simulated server; remote collaboration remains a clearly labeled future contract.

8. **Why use a versioned `AppData` snapshot instead of normalised IndexedDB tables?** A single validated snapshot matches Zustand state, makes import/export and cross-tab sync atomic, and simplifies recovery/conflict copying. Trade-off: writing the entire graph on every edit costs more than row-level updates; for this data scale it is fast and predictable. Dexie tables could be introduced later for large datasets.

9. **How are templates and workspace creation modelled?** `data/workspaceTemplates.ts`, `documentTemplates.ts`, `whiteboardTemplates.ts`, `mindmapTemplates.ts` contain builders; `appendTemplateProject` in `mutators.ts` creates project + tasks + doc + board + map + events + activity with real IDs. `importWorkspaceBundle` remaps IDs to avoid collisions. This keeps template content declarative and creation logic shared.

10. **How does workspace isolation work?** Workspace membership is modelled in `Workspace.members`; projects/tasks/docs/etc reference `workspaceId`. Store actions check membership for writes (e.g., task assignee filtering to workspace members, list scoping). UI selectors (`useWorkspaceProjects`, dashboard filters) scope to `activeWorkspaceId`; guest users can be added as Guest when joining.

11. **Why separate `useUiStore` from the main store?** Ephemeral UI flags (`commandOpen`, `quickCaptureOpen`, `notificationsOpen`, `taskDetailId`, `mobileNavOpen`, `commandMounted`) must not trigger persistence or broadcasts. Keeping them in a tiny non-persisted store means opening overlays never calls `saveSnapshot`.

12. **How is error handling layered?** React render errors → `AppErrorBoundary`; validation errors → Zod parse results rendered inline (import errors, recovery note); storage errors → `storageStatus/storageError` banner; expected permission errors → ignored/return false (task comment edit/delete, reparent cycles); destructive actions require confirmation and often support Undo via toast actions.

13. **What are the key trade-offs in the current design?**
    - Local-only demo auth vs real security (deliberate).
    - Whole-snapshot persistence/sync vs fine-grained tables/CRDTs (simplicity vs concurrency).
    - Rich editor/mindmap/whiteboard libraries lazy-loaded (initial bundle savings vs route-load latency).
    - Zod validation in the entry (data safety vs ~88 kB raw bundle cost).
    - `font-display: optional` (zero CLS vs first-visit webfont on slow networks).

14. **How does the release/deployment architecture work?** Static SPA in `dist/`; Vercel/Netlify rewrites fall back to `/index.html`; hashed assets immutable; `index.html`/`sw.js` revalidate. Vite plugin stamps a deterministic build id into `sw.js` and pre-caches entry assets + DB chunk; new SW installs new cache, activates and deletes old caches. No env/secrets needed.

15. **What would make this production-ready for a real multi-user team?** Add trusted auth/authorization and backend API or sync service, replace last-write-wins snapshots with Yjs/CRDT for text/board concurrency, persist attachments in object storage with signed URLs, add schema migrations, real push notifications with service worker, server-side validation/audit logs, monitoring/error reporting, and stronger E2E/visual regression in CI.

---

## Part E — 10 Testing Questions

1. **What is your testing pyramid here?** Many pure domain/store unit tests (Vitest), component tests with RTL, Playwright E2E for user journeys and reliability, plus automated accessibility (axe-core) and performance/bundle audits. Final suite: 58 unit/component tests across 9 files and 25 Playwright tests across 6 spec files.

2. **How do you test Zustand actions?** `src/store/worknestStore.test.ts` resets the real store before each test with `createSeedData()` and fixed preferences, calls actions, and asserts domain outcomes (task history, notification filtering, workspace isolation, timer transitions, import ID remapping). No mocks of the store itself.

3. **How do you test components that depend on the store?** `src/tests/components.test.tsx` seeds `useWorkNestStore.setState(...)`, renders with RTL, interacts via `userEvent`, and asserts accessible roles/text. Tests cover buttons/loading, confirm dialogs, comment interactions and TaskFormModal validation/creation.

4. **How did you test hydration concurrency?** `src/store/hydration.test.ts` mocks `@/lib/persistence/db` with `vi.hoisted`/`vi.mock`, returns a deferred promise, calls `hydrate()` twice, asserts the two calls share the same promise and only one storage read occurs, then resolves and checks state. It also covers invalid-data recovery notes and thrown storage errors.

5. **How do you test BroadcastChannel without a real browser?** `src/lib/collaboration/localProvider.test.ts` installs a `FakeBroadcastChannel` registry backed by `Map`, uses fake timers for heartbeat expiry, and verifies hello→presence→snapshot flow, leave cleanup, unsupported-API fallback and peer TTL expiry (16.5 s).

6. **How do you test service-worker updates?** `scripts/verify-sw-update.mjs` builds v1, previews it, waits for activation, rebuilds with `WORKNEST_BUILD_NONCE` so `sw.js` gets a new build id, triggers `registration.update()`, waits for `controllerchange` and a single new cache, verifies old cache deletion, reloads online then offline with the new worker, and restores a normal build. Also `e2e/reliability.spec.ts` asserts the built worker has a 12-hex build id and no placeholders.

7. **How did you test conflict-copy preservation deterministically?** `e2e/reliability.spec.ts` starts a BroadcastChannel handshake: tab two listens on a private race channel, clicks "Remove from favorites" and acknowledges synchronously; tab one immediately posts a pre-edit snapshot on `worknest.collab.v1:primary`. The remote snapshot overwrites the unbroadcasted edit, a conflict toast appears, Settings → Data shows the conflict copy, and its downloaded JSON has the local `isFavorite` value while live state reverted.

8. **How do you test offline behavior?** `e2e/phase2.spec.ts` waits for service worker control + cached shell assets, enters the workspace online, sets browser context offline, reloads, and asserts the Dashboard renders from cached shell + IndexedDB. `verify-sw-update` also tests offline reload after worker update.

9. **How did you fix flaky/time-dependent tests?**
    - Focus unit test previously relied on seeded sessions relative to real UTC/date; it now clears Alex's sessions before testing the 4-session long-break cycle.
    - Playwright focus journey asserted a hard-coded 7-day total (`75`) that failed near UTC midnight; it now asserts deterministic UI structure/history.
    - Vitest timeout raised to 15 s to tolerate loaded CI hosts; RTL test doesn't depend on real timers.

10. **What is not covered by automated tests yet?** Visual pixel regression (`toHaveScreenshot`) is not committed to avoid cross-OS font/AA flakiness; Firefox/WebKit runs are not configured; real remote (Vercel/Netlify) deployment smoke awaits account auth; manual screen-reader (NVDA/VoiceOver) sessions are still recommended.

---

## Part F — 10 Performance Questions

1. **How do you measure bundle size in this repo?** `scripts/analyze-bundle.mjs` reads `dist/assets/*.{js,css}`, computes raw, gzip level 9 and brotli sizes, prints totals/entry/largest assets and writes JSON (`docs/phase-3/bundle-after.json`). Entry analysis used Vite `--sourcemap` + `@jridgewell/trace-mapping` to attribute bytes to packages.

2. **What is in the current entry bundle?** After Phase 3: 900.4 kB raw / 266.2 kB gzip. Major contributors: React DOM (~202 kB raw), Zod (~88 kB), seed data (~51 kB), store slices (~46 kB), React Router (~38 kB), Sonner (~33 kB), tailwind-merge (~29 kB), date-fns (~24 kB), workspace templates (~21 kB), WelcomePage (~18 kB), UI/layout/domain helpers. Lazy routes (DocumentEditor 465.6 kB, BarChart/Recharts 377.8 kB, MindMap 256.1 kB, Whiteboard 54.7 kB, CommandPalette 34.7 kB) are separate chunks.

3. **What safe code-splitting did you add in Phase 3?** Dexie/IndexedDB layer moved behind `loadPersistenceDb()` dynamic import (`src/lib/persistence/dbClient.ts`), removing ~97 kB raw / 30 kB gzip from the entry with one 97 kB async chunk fetched after first paint. Total gzip changes by only +0.8 kB due to chunk overhead, while welcome route paints before hydration needs Dexie. CommandPalette/Fuse was already lazy since Phase 2.

4. **Why did you reject a lazy `AppShell` split?** Measuring with `npm run build` showed entry dropped 997→873 kB raw, but asset count jumped 51→93 JS files (55 chunks <2 kB) and total gzip rose 790→805 kB, increasing HTTP request overhead and shared-chunk complexity. Decision: keep AppShell in entry and document smaller high-value split.

5. **Why is Zod still in the initial bundle?** Validation is core to persistence/import safety (`localState` preferences, `schemas.ts`, workspace imports). Making it async would ripple through synchronous store actions (`signIn`, `importWorkspaceBundle`) or require a second validation path. ~88 kB raw is the explicit trade-off for strict runtime validation; future work could lazy-load bundle validation only.

6. **Why keep seed/template data in entry?** The store initializes synchronously with `createSeedData()`, and template builders are referenced by synchronous store actions (`createProjectFromTemplate`, `createDocument`, workspace creation). Deferring them would require async store APIs or a two-phase initialization; documented as a deliberate trade-off.

7. **How did you fix font-driven CLS?** Fontsource's default `swap` caused a bimodal 0.432 CLS when webfonts arrived after first paint on slow mobile. Phase 2 replaced it with local `@font-face` rules in `src/fonts.css` using `font-display: optional` (latin + latin-ext) and unicode ranges. Mobile CLS is consistently 0; fonts still cache for later visits.

8. **How did you optimize whiteboard pointer performance?** Instead of `setState` for every pointermove, `updatePreview`/`updateDraft` store latest values in refs and schedule a single `requestAnimationFrame` flush; clears cancel pending frames. Commit gesture uses the synchronous ref so no data is lost. Replaced `JSON.stringify` equality with `areBoardElementsEqual` that short-circuits on element reference identity and compares structurally.

9. **What are the Lighthouse results and caveats?** Final Phase 3 saved artifacts: mobile 99 Perf / 100 A11y / 100 BP / 100 SEO (FCP 0.9 s, LCP 0.9 s, TBT 110 ms, CLS 0); desktop 100 across (FCP/LCP 0.3 s, TBT 40 ms, CLS 0). Performance scores vary on a loaded Windows host (the same build ranged widely during investigation), so audits are run on an idle machine and saved as JSON.

10. **What performance work would you do next?**
    - Profile React renders on large boards/documents with React DevTools; virtualize very long lists if datasets grow.
    - Explore moving Zod/seed/templates to async boundaries behind a loading state; replace whole-snapshot saves with selective persistence if data scales.
    - Preload critical fonts only when cache-warm or use metric-adjusted fallback fonts to keep `swap` without CLS.
    - Run Lighthouse against the deployed URL with real compression/CDN HTTP/2 and add real-user Web Vitals if hosted.

---

## Part G — Codebase Deep Dives

### G1. How the whiteboard works

Files: `src/features/whiteboards/WhiteboardEditorPage.tsx`, `WhiteboardCanvas.tsx`, `src/lib/domain/board.ts`, `src/lib/export/whiteboard.ts`, `src/features/whiteboards/types.ts`.

- **Data model:** `elements: BoardElement[]` in the board record; each element stores world coordinates (`x`, `y`, `width`, `height`), optional `rotation`, text/style fields, connector references (`fromId`/`toId`) or pen `points`. `resolveSegment` computes live endpoints for attached connectors from element centers clipped to bounds.
- **Rendering:** The canvas container has a pan/zoom viewport transform; inside, an absolutely positioned transformed layer renders SVG for connectors/paths/shapes/text and DOM nodes for sticky/interactive elements. Preview/draft arrays overlay committed elements during gestures.
- **Coordinates & zoom:** `toWorld(clientX, clientY)` converts pointer positions via `getBoundingClientRect()` and viewport state (`viewportRef`). Zoom-at-center/pointer clamps between `MIN_SCALE`/`MAX_SCALE`; `fitToScreen` computes bounds with padding; `zoomIn/Out/Reset/Fit` are exposed through `WhiteboardCanvasHandle`.
- **Gestures:** `handlePointerDown` calls `setPointerCapture`, selects or begins pan/move/resize/rotate/draw/pen/marquee gestures; `handlePointerMove` updates gestures/preview via rAF; `finishGesture` commits move/resize/rotate/draw/pen/marquee selections, or cancels cleanly on `pointercancel`. Snap-to-grid uses `roundTo(..., GRID_STEP)`.
- **Editing/selection:** Double click edits text inline (`beginEditing`), inspector panel edits sticky colours/text/stroke/fill/layers/alignment, copy/paste/duplicate use `cloneElements` with ID remapping, undo/redo stacks store up to 50 `structuredClone` snapshots in the editor page.
- **Collab presence:** cursor world coordinates are throttled (~40 ms) and published via `onCursorChange`; selection IDs publish with presence; peers on the same board render cursors/selections. Demo participants are clearly labelled "Preview" (`DemoCursors`).
- **Export/import:** `boardToSvg` builds a standalone SVG string; `exportWhiteboardSvg` downloads it; `exportWhiteboardPng` rasterises SVG via Image/Canvas; JSON export wraps format/version/title/elements and import validates with `whiteboardImportSchema`.

### G2. How the task state model works

- `Task` (`src/types/domain.ts`) lives inside `AppData.tasks` with `workspaceId`, `projectId`, title, description, `status` (`backlog | todo | in-progress | review | done`), `priority`, `assigneeIds`, `dueDate`, `labels`, `subtasks`, `comments`, `attachments`, `history`, `order`, My Day fields, timestamps and `createdBy`.
- `taskSlice.ts` implements `createTask`, `updateTask`, `moveTask`, `toggleTaskComplete`, duplicate/delete/restore, subtasks, comments, attachments, My Day add/remove/reorder. Updates record activity, task history entries, and send notifications respecting recipient preferences through `mutators.ts` (`addNotification`, `notifyCommentAudience`).
- `moveTask` recalculates per-column `order` with contiguous indices, inserts at target position, records "moved this task to …" history, and triggers activity.
- Pure helpers in `src/lib/domain/tasks.ts` filter/sort/group tasks, compute project progress, status counts, subtask progress, My Day tasks/suggestions, upcoming deadlines and workspace stats. Views derive from these instead of duplicating state.
- Deletion captures the removed entity/snapshot so toast actions can restore it; project deletion returns a snapshot with its tasks/docs/whiteboards/maps/events for undo (`workspaceSlice`/`tests`).

### G3. How IndexedDB persistence works

- `src/lib/persistence/dbClient.ts` exposes cached `loadPersistenceDb()` and synchronous `getLoadedPersistenceDb()`.
- `db.ts` (`Dexie`): `WorkNestDatabase` version 1 stores `snapshots: 'key, updatedAt'`. `loadStoredAppData()` reads `primary`, validates with `parseAppData`; invalid data is copied to `recovery:<Date.now()>` and returns a recovery note; `saveAppData(data)` writes `primary` with timestamp; `listStoredCopies/getStoredCopy/deleteStoredCopy` expose `recovery:*`/`conflict:*`; `saveConflictCopy` retains at most 5 conflict copies by pruning oldest.
- `sessionSlice.hydrate()` coalesces concurrent calls (`hydratePromise`), loads stored data, session/preferences/timer from localStorage, applies appearance, sets state, and refreshes deadline notifications. On errors it seeds sample data and sets `storageStatus: 'error'`.
- `RuntimeBridge` persists whenever `state.data` changes (excluding hydration/sign-in/remote echo special cases), using a monotonically increasing `saveGeneration` so only the latest save updates `lastSavedAt`/status. `pagehide`/visibility hidden trigger a final flush. Unsaved remote snapshots from other tabs are saved locally without re-broadcast.
- Document editing adds a synchronous localStorage journal to survive reloads before IndexedDB commits; the journal is replayed only when the persisted document isn't newer, then deleted.

### G4. How BroadcastChannel synchronization works

- `LocalBroadcastProvider` (room `primary` via `getCollaborationProvider`) uses `BroadcastChannel('worknest.collab.v1:primary')`.
- On `connect`: disconnects old channel, sets status `connected`, posts `{ kind:'hello', from: peerId, sentAt }`, starts 4 s heartbeat. If `BroadcastChannel` is unavailable → status `local-only`.
- On receiving `hello`: if this tab has presence, posts a directed `presence` message (`to: sender`).
- New tab receiving its first directed `presence`: stores peer, emits peers, and if it hasn't requested an initial snapshot yet, sends `request-snapshot` to that peer.
- Peer responds with `lastSnapshot ?? handlers.getSnapshot()` as a directed `snapshot`. Receiver marks `hasRequestedInitialSnapshot`, calls `onSnapshot`, which validates with Zod, handles conflict copy, sets `remoteDataRef` and applies snapshot.
- Heartbeat `tick()` refreshes own presence and removes peers older than 14 s; disconnect sends `leave`; pagehide (non-bfcache) disconnects; presence payload includes page, boardId, cursor and selectedIds for whiteboard awareness.

### G5. Why a single source of truth

All feature views read from one `AppData` graph via `useWorkNestStore`. Updating a task once (`updateTask`/`moveTask`) automatically updates dashboard counts, project progress, calendar deadlines, My Day, search index and analytics because they derive from the same arrays. This removes sync bugs between duplicated lists, makes export/import and cross-tab snapshot sync coherent, and makes undo/restore straightforward. Ephemeral UI state is kept separate in `useUiStore` so it neither persists nor broadcasts.

### G6. Remaining limitations

- Demo profiles are not authentication; storage is unencrypted browser storage.
- Remote/multi-device sync is not implemented; BroadcastChannel is same-browser only.
- Snapshot sync is last-write-wins; conflict copies preserve unbroadcasted local snapshots but do not merge.
- Service worker caches assets on demand; lazy route chunks require one online visit before offline use; SW updates apply after activation/reload.
- `font-display: optional` may show fallback fonts on a slow first visit.
- Zod/seed/templates remain in the entry bundle (~88 kB Zod, ~92 kB seed/templates) for validation/initialization convenience.
- 52 advisory lint warnings remain (React Compiler refs/Date purity/set-state-in-effect, Fast Refresh export warnings).
- Attachments store metadata only; browser notifications are best-effort; parser is rule-based; no touch pinch gesture math; no schema migration runner beyond v1 recovery.

### G7. What would change with Yjs

- **Replace snapshot provider with a Yjs document provider:** move `AppData` collections (tasks, docs, boards, mind maps, comments) into shared Yjs types (`Y.Map`, `Y.Array`) or an ORM-like binding, and sync updates through `y-websocket`/Hocuspocus (or `y-indexeddb` for local persistence).
- **CRDT-based local persistence:** IndexedDB would store Yjs updates/document state instead of a single JSON snapshot; `RuntimeBridge` save generation/whole-snapshot writes would be replaced by update persistence/compaction.
- **Text & whiteboard:** Tiptap would use a collaboration extension bound to a `Y.XmlFragment`; whiteboard elements would become a `Y.Map<elementId, BoardElement>` with awareness for cursors/selections (replacing custom BroadcastChannel presence). Mind map nodes/edges and task ordering would use CRDT maps/arrays.
- **Conflicts:** last-write-wins + conflict copies become unnecessary for merged fields; concurrent edits converge automatically (some semantic conflicts still need UI, e.g., task deleted while edited).
- **Auth & server:** a real backend/Hocuspocus server with auth tokens and document rooms is required for multi-device sync; demo profiles would be replaced by real accounts, and workspace membership enforced server-side.
- **What stays:** UI components, pure derived helpers, validation/import/export, accessibility, tests and deployment pipeline; offline support becomes y-indexeddb + initial sync UX.

---

## Part H — 10 Practical Exercises (solve yourself; solutions intentionally omitted)

1. **Add a "Due this week" filter chip to My Day** using existing `filterTasks`/`matchesTaskFilters`, store selectors and the component patterns in `MyDayPage.tsx`. Write a unit test in `worknestStore.test.ts` or a domain test for the new predicate.
2. **Add a keyboard shortcut for Quick Capture (`C` when not typing)** by inspecting `isEditableTarget` in `src/lib/utils.ts` and `useUiStore.openQuickCapture`. Ensure it doesn't fire when a dialog/input is focused and test it in Playwright.
3. **Make the `useNow` hook update overdue badges at midnight** by replacing one `Date.now()` in `DashboardPage` or `HabitsPage` with a timer tick or `useNow(60_000)`. Verify existing tests and add a test for the displayed state.
4. **Add a new pure domain helper `getTasksDueOn(tasks, date)`** in `src/lib/domain/tasks.ts` with unit tests covering time zones, completed tasks and null due dates. Use it in the Calendar agenda view.
5. **Add a markdown import preview** to Documents: parse a simple markdown file into Tiptap JSON, validate size/extension, show a confirmation modal, then create a document via the store. Write a Playwright test for a valid and invalid file.
6. **Add JSON export for a single task (with comments/subtasks)** in the task detail panel using `downloadTextFile` and a small schema/version wrapper. Validate before copying, and ensure exports include the latest draft title.
7. **Add `Redo`/undo toast action for task deletion** (similar to project restore) by using `restoreTask` and confirming ordering/history are preserved. Test with a keyboard-only Playwright flow.
8. **Create a service-worker message channel** so an open tab can detect a newly activated SW and show a non-blocking "Update available — reload" toast. Add a Playwright or script test that triggers it with two builds.
9. **Implement a dependency-free lightweight `cn` alternative experiment** comparing class-merge behaviour on a branch; measure bundle savings vs risk of conflicting Tailwind utility classes and write a short decision note.
10. **Add a `LocalBroadcastProvider` test for malformed messages and self-echo suppression**, then make `LocalBroadcastProvider` reject messages with invalid `kind`/non-positive `sentAt` and confirm existing tests still pass.

---

## Quick Reference

- **Run app:** `npm run dev`; **preview:** `npm run preview`
- **Checks:** `npm run check` (typecheck + lint + unit tests + build)
- **E2E:** `npx playwright test` (25 tests); production URL: `PLAYWRIGHT_BASE_URL=https://… npx playwright test e2e/production-smoke.spec.ts`
- **Audits:** `npm run audit:bundle`, `npm run audit:a11y`, `npm run audit:lighthouse:mobile|desktop`, `npm run verify:sw-update`
- **Reports:** `docs/phase-3/REPORT.md`, `docs/DEPLOYMENT.md`, `docs/DEMO_SCRIPT.md`, `README.md`

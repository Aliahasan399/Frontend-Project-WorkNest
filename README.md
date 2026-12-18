# WorkNest

**One workspace. Every idea. Better teamwork.**

WorkNest is a premium, frontend-only collaborative workspace for students, developers, freelancers and small distributed teams. It brings projects, Kanban and list planning, rich documents, an interactive whiteboard, mind maps, a calendar, lightweight comments, notifications and personal focus tools into one calm product.

It is built like real software rather than a set of static screens: one normalized domain model powers every view, edits persist to IndexedDB, and same-origin browser tabs genuinely synchronize through `BroadcastChannel`.

![WorkNest dashboard](docs/screenshots/dashboard.png)

## The problem

Daily work is scattered across a task app, a notes app, a whiteboard, a calendar and a timer. Context disappears at every boundary, and people spend more time reporting work than doing it. WorkNest explores a calmer alternative: one shared workspace where a task updated on a Kanban board immediately changes the dashboard, calendar, project progress and My Day list.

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
| **Demo entry & onboarding** | Profile selection (Alex, Sarah, Daniel, Guest), guided four-step tour, choose sample workspaces, create a sample workspace or join Development Team, reset demo data. |
| **Dashboard** | Live greeting, daily overview from real tasks, My Day with quick natural-language add, project pulse cards, upcoming schedule, completion chart, status mix, recent activity and documents needing attention. |
| **Workspaces** | Development Team, University Project and Personal Workspace with isolated projects, tasks, docs, boards, maps, events and activity. Create blank/template workspaces, edit details, manage members and roles, delete with confirmation. |
| **Projects** | Create blank projects or from 10 real templates. Overview, Board, List, Calendar, Documents, Whiteboards, Mind maps, Activity and Settings tabs. Progress is calculated from completed tasks. |
| **Kanban & tasks** | Five columns, drag-and-drop across columns and ordering with keyboard sensor, explicit accessible "Move to" menu, filters, search, sort, task creation modal, list grouping, task detail side panel with inline title/description, status, priority, due date, assignees, labels, subtasks, local file references, comments, mentions, history, duplicate, delete with Undo and My Day pinning. |
| **Rich documents** | Tiptap editor with headings, bold/italic/underline/strike/code, lists, checklists, quotes, code blocks, tables, safe links, horizontal rules, slash-command menu, toolbar, autosave indicators, word/character/read time, folders, favourites, templates, comments with mentions/resolution, Markdown/JSON export and undoable delete. |
| **Whiteboard** | Zoom and pan (buttons, Ctrl/⌘ + wheel, Space + drag), select/multi-select/marquee, sticky notes, text, rectangle, circle, arrow, connector, line, pen and eraser. Move with 8px snapping, resize, rotate, recolour, layer order, alignment, duplicate, copy/paste, delete, undo/redo, fit/reset zoom, JSON import, SVG/PNG/JSON export. Real same-browser tab cursors and selections plus clearly labelled simulated preview cursors. |
| **Mind maps** | React Flow canvas with templates, add child ideas, edit text/description, colour, drag reposition, connect handles or reparent selector (cycle-safe), collapse/expand branches, delete with child reparenting, reset layout, PNG/JSON export. |
| **Comments & notifications** | Task and document threads with replies, editing/deleting own comments, `@mention` detection, resolve/reopen. Central notification drawer with unread counts, filters, mark read/all read, clear, quick preference link and local deadline reminders. |
| **Personal productivity** | My Day planner with drag reordering and suggestions, Quick Capture modal for tasks/ideas/notes/reminders, transparent rule-based natural-language parser, Pomodoro focus timer with custom durations, linked tasks and persistent history, habit and weekly-goal tracker with streaks and 5-week history. |
| **Calendar** | Month, week, day and agenda views combining custom events, task deadlines, project deadlines and completed focus sessions. Add/edit/delete events, filters by project/type, undoable delete. |
| **Search** | `Ctrl/⌘ + K` command palette powered by Fuse.js across projects, tasks, documents, whiteboards, mind maps and actions, with keyboard navigation, grouped results and match highlighting. |
| **Templates** | 10 workspace/project templates with previews and two creation paths: add as a project in the current workspace or create a dedicated workspace. Templates generate real tasks, docs, boards, maps and events. |
| **Data & settings** | Profile, availability, preferred workspace, light/dark/system theme, accent colour, compact density, focus defaults, week start, date format, notification preferences, workspace editing, validated workspace export/import, reset and clear local data. |
| **Portfolio extras** | Technical overview page, error boundary, PWA manifest, production offline app-shell service worker, SPA rewrite configs for Vercel/Netlify, CI workflow, unit/component/E2E tests and this README. |

## Technology stack

Only packages actually used are installed.

- **Core:** React 19, TypeScript (strict), Vite 8, React Router 7
- **UI & accessibility:** Tailwind CSS v4, Radix UI primitives wrapped in shadcn-style components, Lucide icons, Sonner toasts, Motion for purposeful UI transitions, Manrope + Fraunces variable fonts (bundled via Fontsource)
- **State:** Zustand + Immer slices
- **Persistence:** IndexedDB through Dexie, validated with Zod
- **Collaboration:** `BroadcastChannel` local provider with presence (remote provider contract ready)
- **Rich text:** Tiptap 3 / ProseMirror
- **Whiteboard:** custom DOM + SVG canvas engine
- **Mind maps:** `@xyflow/react`
- **Kanban drag-and-drop:** `@dnd-kit/core`, `@dnd-kit/sortable`
- **Charts:** Recharts
- **Utilities:** date-fns, Fuse.js, clsx, tailwind-merge, class-variance-authority, html-to-image
- **Testing:** Vitest, React Testing Library, user-event, Playwright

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
e2e/                    Playwright user journeys + responsive/accessibility smoke checks
public/                 favicon, manifest, Open Graph image, service worker, Netlify redirect
```

### State ownership

`useWorkNestStore` is the single client-side source of truth for domain data. Slices keep responsibilities clear:

- **session:** hydration, profile selection, preferences, active workspace, timer, reset/clear, presence fields
- **workspace:** workspaces, members, projects, template creation, validated workspace import
- **task:** task CRUD, Kanban moves, subtasks, comments, attachments, My Day ordering
- **content:** documents, whiteboards, mind maps and their comments
- **productivity:** notifications, calendar events, habits, quick captures, deadline reminders

Views never duplicate tasks, project progress or deadlines. Dashboard totals, charts, My Day, calendar items, project progress and search are all **derived** from the shared `AppData` object. Ephemeral UI (open dialogs, active task panel, palette visibility) lives in a small separate `useUiStore`, so opening a drawer never triggers persistence.

### Frontend-only by design

There is no custom backend, Express server, database server or fake authentication. That is a deliberate scope choice, not a missing piece:

- Demo profiles are local identities for exploring the product from different roles.
- All data persists in the browser.
- A clean collaboration provider contract and validated workspace import/export keep the door open for a real backend later.

## Collaboration: what actually works

| Mode | Status | What it does |
| --- | --- | --- |
| **Local mode** | Shipped and default | Saves changes to IndexedDB. Same-origin tabs sync snapshots over `BroadcastChannel`. Tabs exchange presence (active page, whiteboard cursor, selected whiteboard elements). Sidebar/top bar indicators show save and sync status. |
| **Demo collaboration mode** | Shipped, clearly labelled | Whiteboard preview cursors and top-bar avatar stacks show scripted sample participants. They are always marked **Preview** and never mutate data. They are not connected clients. |
| **Future remote mode** | Interface ready, not shipped | `CollaborationProvider` and `RemoteProviderConfig` define the transport boundary for WebSocket, Hocuspocus, Yjs network provider or a hosted realtime service. No remote synchronization is claimed today. |

### How same-browser tab sync behaves

1. A new tab connects to the local `BroadcastChannel` room and announces itself.
2. Existing tabs respond with their presence. The new tab asks one peer for a snapshot.
3. Local changes are persisted and broadcast (coalesced briefly). Receiving tabs validate the snapshot with Zod, apply it, and save it locally **without rebroadcasting**, preventing loops.
4. Presence heartbeats expire after 14 seconds. Leaving a tab sends a leave message.
5. If `BroadcastChannel` is unavailable, the provider degrades to `local-only` mode and the UI reports it instead of pretending sync works.

**Honest limitation:** workspace snapshot sync is last-write-wins. It is reliable for ordinary single-user multi-tab use and demos; concurrent edits to different fields in two tabs at the exact same moment can lose one change. A CRDT (for example Yjs for shared text/board state) or an ordered operation log is the right next step for remote or highly concurrent collaboration.

### Whiteboard collaboration

The whiteboard publishes the current cursor in world coordinates and the current selection over the local presence channel. Connected tabs on the same board render each other's cursors, selection outlines and names in screen space. Moving/resizing/drawing is committed as element-array snapshots, so connected tabs stay in sync. Simulated preview cursors are separate, dashed and labelled "Preview".

## Persistence & data integrity

- **Primary storage:** IndexedDB database `worknest-db`, `snapshots` table (`key = primary`). The snapshot includes schema version, timestamp and validated `AppData`.
- **Session/preferences/timer:** small localStorage entries per demo profile (selected user, active workspace, appearance, preferences, focus timer). Keeping these separate from domain data means signing in as another demo profile does not mix UI preferences.
- **Validation:** Zod schemas validate complete snapshots, preferences, workspace bundles and whiteboard imports before they touch application state. Invalid imported files never modify existing data.
- **Recovery:** If IndexedDB contains unreadable data, a copy is preserved under a `recovery:<timestamp>` key before sample data is restored, and the error is surfaced. Clearing all local data is a separate confirmed action.
- **Saving:** Persistence starts immediately on local domain changes and has a `pagehide`/visibility flush as a best-effort safety net. The UI reports `saved`, `saving`, `error` and last-saved time. Autosave inside the document editor is debounced (650 ms) and flushed on unmount/navigation.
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
| `npm run build` | Type-check and production build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm run check` | Typecheck + lint + unit tests + production build |

First E2E run needs Chromium: `npx playwright install chromium`.

## Testing

- **Unit tests** cover task creation/update/deletion/filtering/sorting, project progress and stats, My Day ordering, workspace isolation, template creation, document CRUD and comments, whiteboard edit/duplicate and SVG/JSON export, mind map cycle prevention and branch operations, workspace bundle validation/import, calendar events, habits/streaks, quick-capture conversion, notifications, natural-language parsing, focus timer computations, and store-level focus timer start/pause/resume/complete flows.
- **Component tests** cover buttons/loading state, confirmation dialogs, comment add/reply/resolve/edit interactions, and creating a task through the real form and store.
- **End-to-end tests** cover the seven core journeys: onboarding, project/task management, whiteboard creation/connection/undo/export, document editing and persistence, cross-tab local sync and reload durability, focus timer flow, and command palette/templates/notifications/settings persistence. A second spec checks mobile (390×844), tablet (768×1024), keyboard-only and reduced-motion behaviour.

### Final verification results (December 17, 2026)

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | Passed — 0 errors |
| Lint | `npm run lint` | Passed — 0 errors (advisory React Compiler-style warnings remain) |
| Unit + component tests | `npm test` | **48 passed** across 6 files (includes a seed-wide unique identifier check) |
| End-to-end tests | `npx playwright test` | **11 passed** (7 product journeys + 4 responsive/accessibility checks) |
| Production build | `npm run build` | Succeeded (`dist/` generated; heavy routes are lazy-loaded, the entry chunk is ~1.15 MB / 355 KB gzip) |
| Browser QA | ego-browser + Playwright Chromium | Welcome, dashboard, project board, calendar, documents, whiteboard, mind map, focus, settings and mobile dashboard reviewed in a real browser |

The build prints a chunk-size advisory for the main vendor/entry bundle and a Rolldown directive note from a React runtime dependency; neither affects correctness. Run `npm run check` and `npx playwright test` to reproduce the results.

## Build & deployment

```bash
npm run build
npm run preview   # http://localhost:4173
```

The output in `dist/` is a static single-page app.

- **Vercel:** import the repository; `vercel.json` rewrites all routes to `/index.html`. Build command `npm run build`, output directory `dist`.
- **Netlify:** build command `npm run build`, publish directory `dist`; `public/_redirects` is copied into the build for SPA routing.
- **Any static host:** serve `dist/` and configure a fallback from unknown paths to `/index.html`.

The app has no developer-specific absolute paths and needs no runtime environment variables.

### PWA / offline shell

`public/manifest.webmanifest` makes the app installable. In production builds, `public/sw.js` is registered and caches the app shell plus same-origin static assets; navigation requests fall back to the cached `index.html` when offline. Domain data already lives in IndexedDB, so previously visited builds keep working offline. Development mode intentionally does not register a service worker.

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

- Demo profiles are **not authentication**; browser storage is not encrypted cloud storage and is readable by anyone with access to this browser profile.
- Remote/multi-device collaboration is not implemented. Cross-tab sync works only between same-origin tabs in the same browser profile.
- Snapshot sync is last-write-wins, not a CRDT. See the collaboration section for the recommended evolution.
- Task attachments store names, sizes and MIME types only; contents are not uploaded or persisted.
- Browser notifications are opt-in and best-effort; reliable background push needs a service-worker push service with a backend.
- The natural-language quick task parser is intentionally rule-based and local. It recognises documented phrases (today, tonight, tomorrow, day after tomorrow, in N days/weeks, next week, next/on/by weekday, on/by Month Day, urgent/asap, high/medium/low priority, p1–p4) and does not claim to be AI.
- Whiteboard touch gestures support single-pointer drawing and toolbar zoom; two-finger pinch zoom is handled for trackpads via Ctrl/⌘ + wheel, not dedicated touch pinch math.
- PNG mind map export uses `html-to-image`; if a browser blocks that rasterisation, JSON export still preserves the full diagram.
- The seeded sample dates are relative to the day the data is first created/reset so the workspace always looks current.

## Future improvements

- Implement a remote `CollaborationProvider` (WebSocket/Hocuspocus/Yjs) with authentication tokens fetched from a trusted backend — never embedded in client code.
- Move shared document/whiteboard state to CRDTs with awareness and offline reconciliation.
- Add a real backend/service layer using the existing domain schemas and import validation.
- Optional AI provider interface for document summaries, action-item extraction and project planning, executed server-side.
- Version history and restore for documents and boards; recurring tasks and dependencies; workload view.
- Uploaded attachments via object storage with malware scanning and signed URLs.

## License

MIT © 2026 Ali Ahasan Md Moshiur Rahaman

# WorkNest — Product Demo Script (≈2:45)

A concise, genuine walkthrough for a portfolio review, interview screen-share or recorded demo. Everything shown is real local functionality — no backend, fake AI or simulated remote clients. Simulated whiteboard cursors are labelled **Preview** and are not presented as connected users.

## Setup before recording

1. `npm run dev` → open `http://localhost:5173` (or use a deployed URL).
2. Use a clean browser profile or click **Reset demo data** on the welcome screen so seeded content is predictable.
3. Keep a second browser tab ready for the whiteboard sync moment.
4. Optional: zoom browser to 100–110%, close irrelevant tabs/notifications.

## Timeline & narration

### 0:00–0:20 — Welcome & honest framing

**Do:** Open `/`. Hover the demo profiles; select **Alex Morgan**; leave **Show me around first** unchecked or skip the tour.

**Say:**
> “WorkNest is a frontend-only collaborative workspace: projects, tasks, rich documents, whiteboards, mind maps, calendar and focus tools in one app. There's no backend pretending to be secure auth — these are clearly labelled demo profiles, and everything is saved locally in the browser with IndexedDB.”

### 0:20–0:45 — Dashboard, workspace switching & natural-language quick add

**Do:** On Dashboard, point to **Daily overview** and the greeting. Open **Switch workspace** → choose **University Project**, show data changes, switch back to **Development Team**. In **My Day**, type `Review pull request tomorrow high priority` and click **Add to My Day**.

**Say:**
> “Every number here is derived from one shared task store — nothing is a static card. Workspaces isolate their data. The quick-add parser is deliberately rule-based and local: it turns 'tomorrow high priority' into a real task with a due date and priority.”

### 0:45–1:20 — Projects, Kanban & task collaboration

**Do:** Open **Projects → Website Redesign → Board**. Drag a card between columns (or use the card's **Move to** / actions menu for keyboard accessibility). Click a task title to open the detail drawer; edit status/priority, add a subtask, and post a comment mentioning `@Sarah Chen`. Close the drawer; click the **Notifications** bell to show the mention/assignment notification.

**Say:**
> “Tasks carry labels, assignees, subtasks, attachments metadata, comments and history. The board supports drag-and-drop plus an explicit accessible menu. Mentions create local notifications, and each demo profile can turn notification categories on or off.”

### 1:20–1:50 — Documents & whiteboard

**Do:** Open **Documents → Website Redesign Brief**. Type a short line in the editor, toggle a checklist item and show the **Saved locally** indicator. Open the **Export** menu and export Markdown. Go to **Whiteboards → Homepage Brainstorm**; add a sticky note, recolour it, connect it to an existing note, undo once with `Ctrl/⌘+Z`, then export SVG or JSON.

**Say:**
> “Documents use Tiptap with debounced autosave, a page-exit safety journal, and Markdown/JSON export of the latest draft. The whiteboard is a custom SVG/DOM canvas: pointer gestures, snapping, connectors, undo/redo and PNG/SVG/JSON export are all implemented locally.”

**Optional sync beat:** Open the same whiteboard in the second tab and move the sticky note — the other tab updates over `BroadcastChannel` with a live cursor/selection; the top bar shows connected tabs.

### 1:50–2:20 — Mind map, Calendar, Focus & Habits (rapid tour)

**Do:** Open **Mind map → Website Architecture**; select a node, add a child using the inspector, then **Collapse/Expand** branches. Open **Calendar** and switch Month/Week/Agenda via the segmented control. Open **Focus**, press **Start focus**, then **Pause** and **Reset**. Open **Habits & goals**, click an earlier day to check in and show the 5-week history toggle.

**Say:**
> “The mind map uses React Flow with cycle-safe reparenting; small inline controls only appear once they are large enough to tap, with the inspector always available. Calendar aggregates events, task deadlines, project deadlines and focus sessions. The Pomodoro timer keeps running while you navigate, and habits calculate streaks from real check-ins.”

### 2:20–2:45 — Data controls, offline & close

**Do:** Open **Settings → Data & privacy**: show **IndexedDB saved**, **Local BroadcastChannel**, notification preferences on the Notifications tab, and **Export active workspace JSON** (optionally download). Turn on **Dark** theme from Appearance. If time allows, open DevTools → Network → Offline and reload to show the cached app shell; otherwise mention it was E2E-tested.

**Say:**
> “Settings cover per-profile appearance, notification preferences, recovery/conflict copies and validated workspace import/export. A versioned service worker keeps the app shell and visited assets available offline. The honest limitations are documented in the README: no remote sync or real auth yet, snapshot sync is last-write-wins with best-effort conflict copies, and Yjs/CRDTs would be the next step for truly concurrent editing. Thanks for watching.”

## Recording plan (2–3 minute video deliverable)

- **Format:** 1920×1080 MP4 (or 1440×900 browser capture scaled to 1080p), 30/60 fps, H.264/AAC; optional 9:16 teaser cut for social (same beats, trim to 45–60 s).
- **Capture:** clean browser profile at 100–110% zoom, 1440×900 window, hide bookmarks bar/notifications; record with OBS/Playwright/`docs` capture tooling; use cursor highlight only if it does not obscure UI.
- **Audio:** clear microphone narration following the timeline above (~370–420 words total); subtle background music optional at low volume; no fake customer testimonials or invented metrics.
- **Captions:** burn in or attach SRT captions for accessibility; keep on-screen labels/readability; show real state (`12 elements`, `Saved locally`, IndexedDB saved) rather than speeding through loading states.
- **Shot checklist:** welcome → onboarding → dashboard/workspace switch → NL quick add → board/task drawer/mention notification → document edit + export → whiteboard edit + export (+ optional two-tab sync split-screen) → mind map → calendar/focus/habits montage → settings/data/offline mention → closing title card with repo link and honest limitations.
- **Post-production:** trim dead loading time, zoom 110–125% on key UI moments (sticky note, task drawer, notification toast), end card with GitHub repo link and “Live demo: [add real URL after deployment]”. Do not publish the video with a live link until the deployment is real.
- **Assets to keep for the repo:** final MP4/thumbnail outside or linked from README, plus this script/plan; screenshots in `docs/screenshots/` can be used as chapter cards.

## Backup talking points (if asked)

- **Why no backend?** Deliberate scope to demonstrate React/TypeScript architecture, local-first persistence, validation, accessibility and testing without hiding behind a mock server.
- **Persistence:** IndexedDB via Dexie; localStorage for session/preferences/timer/document journal.
- **Collab:** Transport interface exists; default `LocalBroadcastProvider` uses `BroadcastChannel`, presence heartbeats, snapshot requests, and validation with Zod.
- **Quality:** 58 unit/component tests, 25 Playwright tests, axe-core 25-view audit, Lighthouse reports and bundle analyzer are in `docs/` / `docs/phase-3/`.
- **If asked to show code:** `src/store/worknestStore.ts`, `src/hooks/RuntimeBridge.tsx`, `src/lib/persistence/`, `src/lib/collaboration/localProvider.ts`, `src/features/whiteboards/WhiteboardCanvas.tsx`.

## Reset after demo

Welcome screen → **Reset demo data**, or **Settings → Data & privacy → Clear local data** (returns to welcome).

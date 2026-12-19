# WorkNest — Phase 2 Engineering Quality Report

Date: 2026-12-18  
Branch: `phase-2/engineering-quality` (started from `main` at `39ba818`)  
Scope: leak audit, engineering audit, accessibility, performance, visual QA, expanded testing and focused hardening without adding remote collaboration infrastructure.

## Commit history on this branch

| Commit | Summary |
| --- | --- |
| `bd2d23d` | `chore: add audit tooling, baselines and trim unused dependencies` |
| `191ab80` | `fix(a11y): resolve contrast, labeling, target size and heading issues` |
| `63cd388` | `fix(robustness): harden autosave, recovery copies and notification preferences` |
| `2b564d2` | `perf: defer command palette, drop Motion and stabilize font loading` |
| `a836e50` | `fix(content): repair mojibake in templates page copy` |
| `a008d98` | `test: expand unit, Playwright hardening and axe regression coverage` |
| docs commit | `docs: document Phase 2 verification, audits and deployment readiness` |

## 1. Leak audit

Checked the tracked tree and commit diff against the baseline:

- No `.env` files, private keys, API tokens, credentials, local absolute paths or `dist`/`node_modules`/`test-results` artifacts are tracked.
- No secrets were found in source, tests, scripts, docs or config. The client has no runtime environment variables or embedded backend keys.
- The only personal string present is the public Git commit author identity in history; it is already public on the user's GitHub profile and was not repeated in new docs.
- Added `public/robots.txt` for crawlers (the missing file was causing Lighthouse SEO failures).

## 2. Audit baseline → after

### 2.1 Bundle size (`npm run build && npm run audit:bundle`)

| Metric | Baseline | After | Change |
| --- | ---: | ---: | ---: |
| Assets (JS + CSS) | 51 (49 JS, 2 CSS) | 51 (49 JS, 2 CSS) | same count |
| Total raw | 2,777.0 kB | 2,631.4 kB | −145.6 kB |
| Total gzip | 843.9 kB | 789.9 kB | −54.0 kB |
| Total brotli | 714.0 kB | 667.9 kB | −46.1 kB |
| Entry raw | 1,125.8 kB | 997.1 kB | −128.7 kB |
| Entry gzip | 343.2 kB | 296.2 kB | −47.0 kB |
| Entry brotli | 287.5 kB | 247.9 kB | −39.6 kB |
| CSS raw / gzip | 116.2 kB / 22.8 kB | 112.6 kB / 19.5 kB | fewer font-face rules |

Largest lazy chunks after (not loaded on the welcome route): `DocumentEditorPage` 465.5 kB raw / 145.1 kB gzip, `BarChart` (Recharts) 377.8 kB / 103.0 kB gzip, `MindMapEditorPage` 256.1 kB / 85.4 kB gzip, `WhiteboardEditorPage` 54.7 kB / 16.6 kB gzip, `CommandPalette` 34.7 kB / 12.5 kB gzip.

Artifacts: `docs/phase-2/bundle-baseline.json`, `docs/phase-2/bundle-after.json`.

### 2.2 Lighthouse (preview build on `http://127.0.0.1:4173`, welcome route)

| Mode / category | Baseline | After |
| --- | ---: | ---: |
| Mobile Performance | 96 | **95** |
| Mobile Accessibility | 95 | **100** |
| Mobile Best Practices | 100 | **100** |
| Mobile SEO | 91 | **100** |
| Desktop Performance | 100 | **100** |
| Desktop Accessibility | 95 | **100** |
| Desktop Best Practices | 100 | **100** |
| Desktop SEO | 91 | **100** |

Core Web Vitals (saved final artifacts):

- Mobile after: FCP 0.9 s, LCP 0.9 s, TBT 270 ms, CLS 0, SI 0.9 s (baseline: FCP/LCP 0.9 s, TBT 240 ms, CLS 0).
- Desktop after: FCP 0.2 s, LCP 0.2 s, TBT 0 ms, CLS 0 (baseline: FCP/LCP 0.3 s, TBT 0 ms, CLS 0).

Notes:

- The 95 vs 96 mobile performance difference is within run-to-run host noise; on a loaded Windows host during investigation the identical baseline build ranged from 44 to 100. Both baseline and after were measured with the same Lighthouse CLI config (mobile simulated throttling 4× CPU; desktop preset).
- Investigated a real bimodal mobile CLS issue (0.432 when the webfont arrived after first paint). Replaced Fontsource's `font-display: swap` declarations with local `@font-face` declarations using `font-display: optional` (`src/fonts.css`). Repeated mobile runs then held CLS at 0 with LCP 0.9 s consistently.
- Remaining below-1 Lighthouse performance diagnostics: `valid-source-maps` (production source maps intentionally off to avoid shipping source), TBT-related insight (JS execution on simulated slow CPU), and LCP breakdown insight. Accessibility contrast audit now passes.
- Artifacts: `docs/phase-2/lighthouse-baseline-{mobile,desktop}.json`, `docs/phase-2/lighthouse-{mobile,desktop}.json`.

### 2.3 axe-core accessibility (`npm run audit:a11y`, WCAG 2.2 A/AA tags)

| Metric | Baseline | After |
| --- | ---: | ---: |
| Views audited | 25 | 25 |
| Rule violation groups | 56 | **0** |
| Distinct failing contrast colour pairs | 9+ | **0** |

Baseline issues resolved:

- **Contrast:** darkened `--wn-faint`, `--wn-warning`, `--wn-danger`, `--wn-success`, `--wn-info` tokens for 4.5:1 body contrast; replaced amber `#b07a18` with `#8f5f10` across seeds/templates/constants; removed opacity modifiers on calendar event times, focus tab duration labels and sidebar section labels.
- **Accessible-name mismatches (55 node hits):** removed overriding `aria-label`s from links/buttons with rich visible content (project cards, sidebar logo/account/workspace switcher, topbar search/timer/profile, presence badge, whiteboard card links, task assignee selector), and made day-cell/zoom/collapse labels include visible text. Task detail "Change assignees" text is now part of the name.
- **Nested interactive controls (10 board cards):** Kanban cards now use a real title button with a stretched overlay; drag handle, actions menu and delete are sibling controls rather than descendants of `role="button"`.
- **Target size (16 nodes):** enlarged document checklist checkboxes to 24 px, project links on document/whiteboard/mind map headers to ≥24 px height, and replaced the mind map zoom-min hack with zoom-aware node action controls (hidden below 0.76 zoom where the canvas scales them below 24 px) plus always-visible inspector **Add child / Collapse / Expand** buttons.
- **Other rules:** restored `Tabs`/`TabsList`/`TabsTrigger` misuse in calendar and notification filters with a `SegmentedControl` (`role="group"` + `aria-pressed`), removing invalid `aria-controls`; removed `aria-hidden` from chart wrappers that contained focusable SVG links; added `role="region"`, label and description to the whiteboard canvas; made focus history list keyboard-scrollable; changed mobile welcome page to a single visible `h1` with `h2` subsections.
- **Template mojibake:** repaired pre-existing corrupted UTF-8 sequences (`â€”`, `â€¦`, `Â·`) in `TemplatesPage.tsx` found during visual review. Also fixed the selector in the existing demo journey test for the project card's new accessible name.

Artifacts: `docs/phase-2/axe-baseline.json`, `docs/phase-2/axe-after.json`.  
Reusable script: `scripts/axe-audit.mjs`.

### 2.4 Tests

| Suite | Baseline | After |
| --- | ---: | ---: |
| Vitest unit/component | 48 passed / 6 files | **55 passed / 8 files** |
| Playwright E2E | 11 passed | **17 passed** |

Added unit/component coverage:

- Notification preference filtering per recipient profile (assignment, mention, comment).
- Board element structural equality (key order, geometry/text/points/connectors, references, length).
- Store hydration concurrency coalescing, recovery note on invalid data and fallback when storage throws.
- Made the focus-timer test deterministic by clearing seeded sessions relative to real time (it previously depended on UTC date/time-of-day).

Added Playwright coverage (`e2e/phase2.spec.ts`, `e2e/accessibility.spec.ts`):

1. Document autosave: title debounce without blur, body/title immediate-reload exit journal, export of pending latest title/body to Markdown and JSON.
2. Whiteboard SVG/PNG/JSON export signatures and content; validated JSON import round trip; invalid import rejection; undo of import.
3. Production service-worker offline test: wait for worker control + cached shell/assets, enter workspace online, reload offline, dashboard renders from cache + IndexedDB.
4. Invalid IndexedDB data recovery: corrupt primary snapshot, reload, enter workspace, see recovery note and downloadable recovery copy in Settings → Data, download exact corrupted payload, delete copy.
5. Notification preference persistence after reload and copy check.
6. axe-core regression across core views, board, task drawer, document, whiteboard, mind map, calendar, focus, habits, settings data/dark theme, command palette and create-project dialog — zero WCAG A/AA violations.
7. Existing responsive/keyboard/reduced-motion checks (mobile 390×844, tablet 768×1024) continue to pass; whiteboard/mind map/DocumentEditor link/checkbox changes are exercised.

### 2.5 Visual QA

Captured and inspected Playwright Chromium screenshots at desktop 1440×900, tablet 768×1024 and mobile 390×844 (welcome, dashboard, board, document editor, whiteboard, mind map, calendar, focus, habits, settings data, dark dashboard). Results:

- Zero console/page errors on captured views.
- No unintended page-level horizontal overflow (also asserted in responsive tests).
- Found and fixed: whiteboard seed mojibake, document editor loading skeleton timing captured before hydration, mind-map fit-to-screen regression caused by our initial `minZoom` workaround (reverted; inspector controls added), and heading hierarchy on mobile welcome.
- Temporary screenshots were kept outside the repository; portfolio screenshots in `docs/screenshots/` remain the committed set.

## 3. Engineering improvements

### 3.1 Document autosave & export hardening (`DocumentEditorPage.tsx`, `localState.ts`)

- Title autosaves after 500 ms (body remains 650 ms); both flush on unmount and `pagehide`/`visibilitychange`.
- Added a synchronous localStorage journal (`worknest.document-draft.v1.<id>`) written on exit. It records the latest title, body and base revision so an immediate reload recovers edits when the async IndexedDB write is interrupted. The journal is replayed only when newer than the persisted document revision, then removed.
- Export/duplicate/delete flush latest drafts; Markdown/JSON export uses the current title/content even while autosave is pending.
- E2E covers immediate reload (title + body marker) and pending export.

### 3.2 Conflict & recovery copies (`db.ts`, `RuntimeBridge.tsx`, `SettingsPage.tsx`)

- IndexedDB recovery copies (`recovery:*`) from invalid data remain preserved and are now listed in **Settings → Data & privacy** with timestamp, size, schema version, JSON download and delete actions.
- Incoming cross-tab snapshots cancel a pending local broadcast; if they overwrite an unbroadcasted local edit, the local snapshot is stored as a bounded `conflict:*` copy (max 5) and a toast links to Settings → Data.
- This is a recovery aid, not a merge; snapshot sync remains last-write-wins.

### 3.3 Notification preferences & hydration

- `addNotification` now maps `assignment`/`mention`/`comment`/`deadline` to the recipient's stored preference keys and skips creating disabled types; browser push remains separately opt-in.
- `hydrate()` coalesces concurrent calls (React StrictMode / double effects) into one IndexedDB read and shares the promise.
- Settings copy clarifies that disabling a category stops new notifications while earlier notifications stay in history.

### 3.4 Whiteboard responsiveness & equality

- Replaced per-pointermove JSON stringify equality with reference-short-circuiting structural equality (`areBoardElementsEqual`).
- Throttled pointer preview/draft state updates to one animation frame per frame; commit still reads the latest synchronous ref, and frames are cancelled on unmount/clear.

### 3.5 Performance changes

- Removed unused packages: `@dnd-kit/modifiers`, `@radix-ui/react-toggle-group`, `@radix-ui/react-separator`, `@radix-ui/react-avatar`, `@radix-ui/react-label`, and `motion`.
- Replaced the only Motion usage (welcome create-workspace panel) with a CSS keyframe; removed `MotionConfig` wrapper while keeping reduced-motion CSS support.
- Lazily loaded `CommandPalette` (with Fuse.js) after first open; kept it mounted for closing animation via `useUiStore.commandMounted`.
- Local `@font-face` declarations with `font-display: optional` for bundled Manrope/Fraunces variable fonts (latin + latin-ext), eliminating late webfont-swap CLS and removing unused Fontsource subset CSS.

## 4. Files changed / added

**Added**

- `scripts/analyze-bundle.mjs`, `scripts/axe-audit.mjs`
- `public/robots.txt`
- `src/fonts.css`
- `e2e/phase2.spec.ts`, `e2e/accessibility.spec.ts`
- `src/lib/domain/board.test.ts`, `src/store/hydration.test.ts`
- `docs/phase-2/` (baseline + after bundle/Lighthouse/axe JSON, this report)

**Modified (by area)**

- Accessibility/UI: `src/index.css`, `src/components/layout/{AppShell,PresenceBadge,Sidebar,Topbar}.tsx`, `src/components/ui/controls.tsx`, `src/features/welcome/WelcomePage.tsx`, `src/features/calendar/CalendarWorkspace.tsx`, `src/features/dashboard/DashboardPage.tsx`, `src/features/notifications/NotificationsDrawer.tsx`, `src/features/projects/{ProjectBoard,ProjectCard}.tsx`, `src/features/tasks/TaskDetailPanel.tsx`, `src/features/productivity/{FocusPage,HabitsPage}.tsx`, `src/features/mindmaps/{MindMapEditorPage,MindMapsPage}.tsx`, `src/features/whiteboards/{WhiteboardsPage,WhiteboardCanvas,WhiteboardEditorPage}.tsx`, `src/data/{documentTemplates,seed,whiteboardTemplates,workspaceTemplates,mindmapTemplates}.ts`, `src/lib/domain/constants.ts`, `src/features/templates/TemplatesPage.tsx`.
- Robustness/persistence: `src/features/documents/DocumentEditorPage.tsx`, `src/features/settings/SettingsPage.tsx`, `src/hooks/RuntimeBridge.tsx`, `src/lib/persistence/{db,localState}.ts`, `src/lib/domain/board.ts`, `src/store/{mutators,useUiStore}.ts`, `src/store/slices/sessionSlice.ts`, `src/main.tsx`.
- Tests/tooling/config: `e2e/journeys.spec.ts`, `src/store/worknestStore.test.ts`, `package.json`, `package-lock.json`.

## 5. Verification commands (final code)

| Command | Result |
| --- | --- |
| `npm run check` | Exit 0 — typecheck, lint (0 errors, 58 advisory warnings), 55 unit/component tests, production build |
| `npm run test` | 8 files, 55 tests passed |
| `npx playwright test` | 17 tests passed (3.4 min final run) |
| `npm run audit:a11y` (preview running) | 25 views, 0 violation groups |
| `node scripts/analyze-bundle.mjs --json docs/phase-2/bundle-after.json` | 51 assets, 789.9 kB gzip total, 296.2 kB gzip entry |
| `npm run audit:lighthouse:mobile` / `:desktop` | Saved artifacts as above (95 / 100 / 100 / 100 mobile; 100 / 100 / 100 / 100 desktop) |
| Visual Playwright capture script | No console errors across captured desktop/mobile/tablet views |

Note: `npm run audit:lighthouse:*` needs a running preview (`npm run preview`) and Chrome available; set `CHROME_PATH` if Lighthouse cannot locate Chrome. `npm run audit:a11y` defaults to `http://127.0.0.1:4173`.

## 6. Remaining limitations & deployment readiness

- **Deployment readiness:** static SPA output in `dist/` with `vercel.json` rewrites and Netlify `_redirects`; no runtime env vars, no backend, no secrets. Deployable to any static host. CI workflow is present from Phase 1; the new audit scripts are documented for local/manual verification.
- **Not implemented by scope:** real authentication, remote/multi-device sync, push service, CRDT merging, server-side persistence. Remote collaboration contract remains a future-provider interface only.
- **Conflict handling:** last-write-wins snapshot sync remains; conflict copies preserve unbroadcasted local snapshots for manual download/restore but do not auto-merge.
- **Offline:** service worker caches shell and assets on demand; lazy routes must have been visited online once before offline use. Verified in Chromium with Playwright.
- **Fonts:** `font-display: optional` trades first-visit webfont rendering on slow connections for zero layout shift; fonts are cached for subsequent visits.
- **Build advisories:** entry chunk 997.1 kB raw / 296.2 kB gzip (>500 kB Vite advisory; shared React/store/Dexie/Zod/sonner code); Rolldown `use no memo` directive warning from `react-compiler-runtime`; lint retains 58 advisory warnings (refs during render, impure Date in render, set-state-in-effect patterns).
- **Lighthouse variance:** performance scores depend on host load; CLS is now consistently 0 after the font change. Re-run audits on an idle machine.
- **Data migration:** schemaVersion 1 with strict validation and recovery copies, but no forward migration framework yet.
- **Attachments / browser notifications / natural-language parser / whiteboard touch pinch:** unchanged limitations from README (metadata-only attachments, opt-in best-effort notifications, rule-based parser, no dedicated two-finger pinch math).

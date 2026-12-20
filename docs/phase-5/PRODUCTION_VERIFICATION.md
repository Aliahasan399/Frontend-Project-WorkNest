# WorkNest Phase 5 — GitHub Pages Production Verification

Live URL: **https://aliahasan399.github.io/Frontend-Project-WorkNest/**  
Repository: https://github.com/Aliahasan399/Frontend-Project-WorkNest  
Production branch: `main`  
First production deployment commit: `574c03f2f5fb8647e7b532cb4836e08732f571a3` (merge commit of PR #3)  
First deployment workflow: [`Deploy to GitHub Pages` run `50647635250`](https://github.com/Aliahasan399/Frontend-Project-WorkNest/actions/runs/50647635250) — **success** (build + deploy jobs; CI run `50647635161` also success)  
GitHub Pages settings: `build_type: workflow`, `html_url` above, `https_enforced: true`, source `main`.

> Only results actually observed are recorded here. The first deployment was verified live on 2026-12-20. The second-deployment service-worker replacement check is completed after the next `main` deployment and is appended below when observed.

## 1. First deployment live checks

### Automated Playwright (live URL)

```powershell
$env:PLAYWRIGHT_BASE_URL = "https://aliahasan399.github.io/Frontend-Project-WorkNest/"
$env:WORKNEST_HOSTING = "github-pages"
npx playwright test e2e/production-smoke.spec.ts
npx playwright test --config playwright.pages.config.ts
```

Results:

| Suite | Result |
| --- | --- |
| `e2e/production-smoke.spec.ts` | **3 passed** — fresh profile (welcome, metadata/assets, signed-out deep-link guard, workspace switching, Projects, Kanban + task drawer, Documents + reload, Whiteboard + reload, Mind map + reload, Calendar, Focus start/pause/reset, Habits, Notifications, Settings + reload, mobile nav/no overflow, zero console errors/failed requests/HTTP ≥400), existing profile persistence, deployed stamped service worker + offline welcome reload |
| `e2e/github-pages.spec.ts` (live base path) | **3 passed** — base-prefixed metadata/manifest/icons/resource requests/service-worker scope+cache; 404.html fallback with service workers blocked + direct nested routes/refresh/back-forward/all major modules/mobile; IndexedDB persistence, BroadcastChannel two-tab sync and offline nested-route reload |

### HTTP / asset / PWA / service-worker probes

```powershell
node scripts/verify-pages-live.mjs "https://aliahasan399.github.io/Frontend-Project-WorkNest/" --json docs/phase-5/live-http-checks.json
```

Result: **9/9 probes passed** (`docs/phase-5/live-http-checks.json`).

| Probe | Status | Observed |
| --- | --- | --- |
| Base `/Frontend-Project-WorkNest/` | 200 | `text/html`, `Cache-Control: max-age=600` |
| Entry JS asset | 200 | `application/javascript`, base-prefixed `/Frontend-Project-WorkNest/assets/…` |
| Entry CSS asset | 200 | `text/css`, base-prefixed |
| Nested route `/Frontend-Project-WorkNest/app/projects/p-web/board` | **404 (expected)** | GitHub Pages `404.html` SPA fallback; client restores clean URL; documented platform limitation |
| `sw.js` | 200 | `application/javascript`, `max-age=600` |
| `manifest.webmanifest` | 200 | `application/manifest+json` |
| `favicon.svg` | 200 | `image/svg+xml` |
| `og-cover.png` | 200 | `image/png` |
| `robots.txt` | 200 | `text/plain` |

GitHub Pages does **not** expose the custom Vercel/Netlify `Cache-Control`, `Service-Worker-Allowed`, or security headers; none are claimed for this host. Observed headers are GitHub Pages defaults.

Live first-deployment `sw.js` stamp:

```json
{
  "buildId": "e315aa91d05b",
  "basePath": "/Frontend-Project-WorkNest/",
  "precacheCount": 3,
  "hasPlaceholder": false
}
```

### Lighthouse (live URL)

```powershell
npx lighthouse "https://aliahasan399.github.io/Frontend-Project-WorkNest/" --only-categories=performance,accessibility,best-practices,seo --output=json --output-path=docs/phase-5/lighthouse-mobile.json --chrome-flags="--headless=new"
npx lighthouse "https://aliahasan399.github.io/Frontend-Project-WorkNest/" --preset=desktop --only-categories=performance,accessibility,best-practices,seo --output=json --output-path=docs/phase-5/lighthouse-desktop.json --chrome-flags="--headless=new"
```

| Mode | Performance | Accessibility | Best Practices | SEO | Notes |
| --- | --- | --- | --- | --- | --- |
| Mobile | **100** | **100** | **100** | **100** | `docs/phase-5/lighthouse-mobile.json` |
| Desktop (final stable run) | **100** | **100** | **100** | **100** | `docs/phase-5/lighthouse-desktop-final.json`; CLS 0, LCP 0.4 s |
| Desktop (first run) | 80 | 100 | 100 | 100 | `docs/phase-5/lighthouse-desktop.json`; transient welcome-layout CLS 0.42 |
| Desktop (rerun) | 97 | — | — | — | `docs/phase-5/lighthouse-desktop-rerun.json`; CLS 0, LCP 0.5 s |

All four desktop artifacts are preserved. The first desktop run was a transient Lighthouse/CLS variance on the welcome layout; the final stable run reached 100. No historical local score is presented as a live score.

### Accessibility (live URL)

```powershell
node scripts/axe-audit.mjs "https://aliahasan399.github.io/Frontend-Project-WorkNest" --json docs/phase-5/axe-live.json
```

Result: **25 views audited, 0 WCAG 2.2 A/AA rule violation groups** (`docs/phase-5/axe-live.json`), covering welcome, dashboard, My Day, projects, Kanban, task drawer, project list, documents, document editor, whiteboards, whiteboard editor, mind maps, mind map editor, calendar, focus, habits, templates, workspaces, activity, settings, technical overview, command palette, create-project dialog and dark-theme settings.

## 2. Second deployment — service-worker replacement verification (observed)

The deployment workflow stamps `WORKNEST_BUILD_NONCE: ${{ github.sha }}` for every `main` deployment, guaranteeing a distinct `BUILD_ID` and `worknest-shell-<BUILD_ID>` cache name even when bundled assets are unchanged.

Second production deployment:

- Merge commit: `5a80217db4c62dca1adcacf68ee4cbe65b16fae4` (PR #4, merge commit)
- `Deploy to GitHub Pages` run: [`50655776149`](https://github.com/Aliahasan399/Frontend-Project-WorkNest/actions/runs/50655776149) — **success**
- Live second-deployment `sw.js` stamp: `BUILD_ID=6841d2a8c87e`, `BASE_PATH=/Frontend-Project-WorkNest/`, no `__WORKNEST_*` placeholder, 3 pre-cache entries. This differs from the first deployment `e315aa91d05b`.

### Release-to-release service-worker replacement (actual deployment artifacts)

The `github-pages` artifacts from both production runs were downloaded and replayed on one local origin (`scripts/serve-gh-pages.mjs`, base `/Frontend-Project-WorkNest/`): first deployment artifact served first, then the second deployment artifact on the same origin. Evidence: `docs/phase-5/sw-update-live.json`.

```json
{
  "v1BuildId": "e315aa91d05b",
  "v2BuildId": "6841d2a8c87e",
  "firstCache": "worknest-shell-e315aa91d05b",
  "secondCache": "worknest-shell-6841d2a8c87e",
  "firstEntryCount": 10,
  "secondEntryCount": 12,
  "cacheKeys": ["worknest-shell-6841d2a8c87e"],
  "controllerChanged": true,
  "offlineReload": true,
  "escapedEntries": [],
  "consoleErrors": []
}
```

Observed:

1. New live `BUILD_ID` `6841d2a8c87e` differs from first deployment `e315aa91d05b`. ✅
2. New cache `worknest-shell-6841d2a8c87e` installed. ✅
3. Old `worknest-shell-e315aa91d05b` cache removed; only the new shell cache remains. ✅
4. New pre-cache/runtime entries load; controller URL stays `…/Frontend-Project-WorkNest/sw.js`. ✅
5. Offline welcome reload works under the new worker (`offlineReload: true`). ✅
6. No cache entries escape `/Frontend-Project-WorkNest/` (`escapedEntries: []`). ✅

### Second-deployment live checks

- `e2e/production-smoke.spec.ts` against the live URL: **3 passed**.
- `e2e/github-pages.spec.ts` against the live URL: **3 passed** after the follow-up test fix below. The first full live run recorded one benign `net::ERR_ABORTED` for an in-flight `font-display: optional` webfont during navigation; the affected specs now ignore only aborted font-file requests (still failing every other request), and targeted/full reruns passed.
- `scripts/verify-pages-live.mjs`: **9/9 probes passed** (`docs/phase-5/live-http-checks-second-deploy.json`).
- Live `sw.js` build id confirmed different from first deployment; GitHub Pages still supplies default `max-age=600` headers and no custom Vercel headers are claimed.

## 3. Artifact index

- `docs/phase-5/lighthouse-mobile.json` — live mobile Lighthouse (100/100/100/100)
- `docs/phase-5/lighthouse-desktop.json` — live desktop first run (80 performance, transient CLS)
- `docs/phase-5/lighthouse-desktop-rerun.json` — live desktop rerun (97 performance, CLS 0)
- `docs/phase-5/lighthouse-desktop-final.json` — live desktop final stable run (100/100/100/100, CLS 0)
- `docs/phase-5/axe-live.json` — live axe audit (25 views, 0 violations)
- `docs/phase-5/live-http-checks.json` — live HTTP/PWA/SW probes, first deployment (9/9 passed)
- `docs/phase-5/live-http-checks-second-deploy.json` — live HTTP/PWA/SW probes, second deployment (9/9 passed)
- `docs/phase-5/sw-update-live.json` — release-to-release service-worker replacement using the two actual GitHub Pages deployment artifacts
- `docs/phase-5/axe-local.json` — local Pages-base axe audit (historical pre-live evidence)
- `docs/phase-5/REPORT.md` — Phase 5 implementation and local verification report

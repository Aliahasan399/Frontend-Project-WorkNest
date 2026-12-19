# WorkNest Public Launch & Release Checklist (Phase 4)

> **Historical Phase 4 plan — superseded by Phase 5:** PR #1 (`dd5b69c`) and PR #2 (`ca58b83`) have since been merged into `main`. Vercel authentication was unavailable, so primary production hosting moved to **GitHub Pages** (free, GitHub Actions deployment). See [`docs/DEPLOYMENT.md`](DEPLOYMENT.md) and [`docs/phase-5/REPORT.md`](phase-5/REPORT.md) for the active deployment/verification plan. This file is preserved as the Phase 4 record; Vercel steps below remain an optional alternative.

Status as of 2026-12-19 (Phase 4 snapshot): **prepared, not merged, not deployed**.

## 1. Git integration — PR #1 (`phase-3/production-release` → `main`)

### Current verified state

- **PR:** [#1 Phase 2 & 3: engineering quality and production release](https://github.com/Aliahasan399/Frontend-Project-WorkNest/pull/1)
- **State:** OPEN, `MERGEABLE`, `mergeStateStatus: CLEAN`
- **Head:** `69dc181` (`docs: record Phase 3 CI verification results`)
- **Base:** `main` at `39ba818`
- **Contains:** 14 commits — all 7 Phase 2 commits (`bd2d23d` … `b74405c`) + all 7 Phase 3 commits (`37cfa16` … `69dc181`). `main` (`39ba818`) is an ancestor of the PR head; branch is fully pushed and working tree is clean.
- **CI on PR head:** both runs green — PR run `50356244742` (verify: npm ci, typecheck, lint, 58 unit tests, Playwright Chromium install, 25 Playwright tests, build, artifact checks) and push run `50355975483`.
- **Known red run on `main`:** `50200342243` failed on the old time-dependent focus E2E assertion; fixed on this branch and covered by green PR CI.

### Safe merge plan (requires user authorization — do not merge automatically)

1. User reviews PR #1 on GitHub (Files changed / checks). No merge conflicts exist.
2. Merge using **Create a merge commit** (preferred) rather than squash/rebase: it preserves the verified commit hashes referenced throughout `docs/phase-2/REPORT.md` and `docs/phase-3/REPORT.md`. Do **not** force-push, rebase or rewrite `main`.
3. GitHub will run CI on `main` for the merge commit; confirm run is green (`gh run list --branch main --limit 3`). The existing CI trigger includes `main`, Phase 2/3/4 branches and pull requests.
4. Sync local main safely:
   ```powershell
   git switch main
   git pull --ff-only origin main
   ```
5. Keep `phase-2/engineering-quality` and `phase-3/production-release` branches for history.
6. Phase 4 docs/tooling live on `phase-4/public-launch` (this branch, based on `69dc181`) and can be merged in a follow-up PR after PR #1.

**Can PR #1 be merged?** Yes — safe, conflict-free, CI-verified. Phase 4 intentionally does not merge it without explicit authorization.

## 2. Deployment through Vercel (from `main`)

> **Order matters:** merge PR #1 first. `main` at `39ba818` still contains the old invalid `vercel.json` comment and pre-Phase-3 release config; deploying before the merge would fail Vercel config parsing.

### Requirements check

| Requirement | Status |
| --- | --- |
| Deploy from `main` | After PR #1 merge (Production Branch = `main`) |
| Vite configuration | `vite.config.ts` valid; build output `dist`; Vite 8 + React/Tailwind plugins; SW stamping plugin; `npm run build` runs `tsc -b && vite build` |
| Build command / output | `npm run build` → `dist/` |
| SPA routing | `vercel.json` rewrite `/(.*)` → `/index.html`; local preview direct nested routes + refresh verified |
| Security & cache headers | `vercel.json` headers: immutable `/assets/(.*)`, revalidate `/`, `/index.html`, `/sw.js`, `Service-Worker-Allowed: /`, nosniff, referrer, frame, permissions policy — 37/37 local config checks pass |
| PWA assets | `manifest.webmanifest`, 192/512 PNG icons, maskable icon, apple-touch-icon, favicon, versioned SW pre-caching shell/entry/DB chunk |
| Open Graph assets | `og-cover.png` 1200×630 + OG/Twitter meta (currently relative URLs; absolute URLs to be set after real domain is known) |
| Service worker behavior | Stamped build id, old-cache purge, offline reload verified locally + two-build update script (`verify:sw-update`) |
| Account auth | **Pending user** — no Vercel CLI, `VERCEL_TOKEN` or authenticated session in this environment |

### Vercel dashboard steps (user handles login)

1. Merge PR #1 to `main` (or deploy the merged main commit).
2. Open <https://vercel.com/new> and import `Aliahasan399/Frontend-Project-WorkNest`.
3. Framework preset: **Vite**. Root directory: `./`. Build command: `npm run build`. Output directory: `dist`. Node.js: **22.x**. Install command: `npm ci` (default with lockfile). No environment variables.
4. Production branch: `main`. Deploy.
5. Send back the real production URL (`https://<project>.vercel.app` or custom domain). Do not use/commit a guessed URL.

### CLI alternative (only after user auth/token approval)

```powershell
# User completes authentication outside this repo (npx vercel login or sets VERCEL_TOKEN in their shell)
git switch main
git pull --ff-only origin main
npx vercel --prod
# Paste the real production URL into the verification command below.
```

## 3. Post-deploy live verification (Task 3 — when URL is provided)

Replace `<LIVE_URL>` with the actual deployed URL.

```powershell
$env:PLAYWRIGHT_BASE_URL = "<LIVE_URL>"
npx playwright test e2e/production-smoke.spec.ts
Remove-Item Env:PLAYWRIGHT_BASE_URL
```

The 3-test production smoke suite now covers, against the real URL:
1. Fresh profile — metadata/static assets, signed-out deep-link guard, workspace switching, Projects, Kanban + task drawer, Documents + direct reload, Whiteboard + reload, Mind map + reload, Calendar, Focus start/pause/reset, Habits, Notifications, Settings + reload, mobile nav/no overflow, zero console errors/failed requests/HTTP ≥400.
2. Existing profile — stored session + My Day edit persisted across new page and reload.
3. Deployed shell — stamped `/sw.js` build id, versioned cache, offline reload of the welcome shell, and (external URL only) Vercel header assertions (`Cache-Control` immutable assets, revalidated `/sw.js` + HTML, `Service-Worker-Allowed`, security headers).

Additional live checks to run and save under `docs/phase-4/`:

```powershell
$env:CHROME_PATH = "<chrome-path>"
npx lighthouse <LIVE_URL> --only-categories=performance,accessibility,best-practices,seo --output=json --output-path=docs/phase-4/lighthouse-mobile.json --chrome-flags="--headless=new --no-sandbox"
npx lighthouse <LIVE_URL> --preset=desktop --only-categories=performance,accessibility,best-practices,seo --output=json --output-path=docs/phase-4/lighthouse-desktop.json --chrome-flags="--headless=new --no-sandbox"
node scripts/axe-audit.mjs <LIVE_URL> --json docs/phase-4/axe-live.json
```

Manual/live checks:
- Direct URL + refresh: `/app/projects/p-web/board`, `/app/documents/doc-web-brief`, `/app/whiteboards/wb-homepage`, `/app/mindmaps/mm-site`, `/app/settings?tab=data`.
- Two tabs open + edit → tab presence + sync; close tab → presence removed.
- DevTools → Application → Service Workers: active worker controls page; cache `worknest-shell-<id>`; offline reload renders welcome shell; after a second deployment, re-run `PLAYWRIGHT_BASE_URL` smoke and verify `BUILD_ID` / cache name changed and old cache removed.
- Check response headers for `/`, `/assets/*.js`, `/sw.js`.
- Verify `/robots.txt`, `/manifest.webmanifest`, `/og-cover.png` return 200; test OG preview in a social debugger (LinkedIn Post Inspector / opengraph.xyz) once absolute URLs are set.
- Mobile 390×844 and desktop 1440×900 visual pass + no console errors/failed requests.

A second deployment is needed to validate real service-worker update on Vercel; local two-build verification is already proven with `npm run verify:sw-update`.

## 4. Post-deploy release finalization (Task 6 — only after live verification passes)

1. Add `docs/phase-4/production-test-results.md` (or JSON) with real command outputs, URLs, timestamps and any bugs fixed.
2. Update `README.md`:
   - Add real **Live demo** URL in the hero/links and deployment section.
   - Replace “pending Vercel deployment” wording.
3. Update `index.html`:
   - `og:url` = real production URL.
   - `og:image` and `twitter:image` = `https://<domain>/og-cover.png` (absolute, preserving PNG dimensions/alt).
   - Rebuild, redeploy, re-run production smoke + verify social preview.
4. Preserve every phase report (`docs/phase-1` if present, `docs/phase-2`, `docs/phase-3`, `docs/phase-4`) and baseline/after artifacts.
5. Create annotated release tag only after the production-verified commit is on `main`:
   ```powershell
   git switch main
   git pull --ff-only origin main
   git tag -a v1.0.0 -m "WorkNest v1.0.0 — public portfolio release"
   git push origin v1.0.0
   ```
   (Not created yet because deployment and live verification have not happened.)
6. Optional: create a GitHub Release from `v1.0.0` with screenshots, live link and phase reports.

## 5. Rollback plan

- **Vercel:** Deployments → previous deployment → Promote to Production / Instant Rollback.
- No database/server migration; IndexedDB v1 recovery copies preserve invalid local snapshots; service-worker cache version changes on next visit and deletes older shell caches.
- If live regression is discovered: roll back on Vercel first; open a focused fix commit on a branch, verify locally (`npm run check`, `npx playwright test`, `npm run verify:deploy-config`), then redeploy; never force-push `main`.

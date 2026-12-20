# WorkNest Deployment Guide (GitHub Pages, Vercel & Netlify)

WorkNest is a static single-page application (Vite build → `dist/`). There is **no backend, database server, or runtime environment variable** required. All user data stays in the visitor's browser (IndexedDB + localStorage).

> **Current hosting status (Phase 5 — live):** GitHub Pages is the primary free hosting target and is deployed from `main` with **Source: GitHub Actions**. Live site: **<https://aliahasan399.github.io/Frontend-Project-WorkNest/>**. The first production deployment came from merge commit `574c03f` (run [`50647635250`](https://github.com/Aliahasan399/Frontend-Project-WorkNest/actions/runs/50647635250), success); the second from `5a80217` (run [`50655776149`](https://github.com/Aliahasan399/Frontend-Project-WorkNest/actions/runs/50655776149), success). Both passed live Playwright checks; the first also passed Lighthouse/axe/HTTP/PWA/SW verification. Each `main` deployment stamps `WORKNEST_BUILD_NONCE=${{ github.sha }}`, and release-to-release service-worker replacement was verified with the two actual deployment artifacts (`e315aa91d05b` → `6841d2a8c87e`, old cache removed, offline reload works). Evidence: [`docs/phase-5/PRODUCTION_VERIFICATION.md`](phase-5/PRODUCTION_VERIFICATION.md) and [`docs/phase-5/REPORT.md`](phase-5/REPORT.md). Vercel and Netlify configs remain untouched as alternatives.

## 1. Hosting comparison

| Host | Base path | SPA deep links | Custom headers | Deployment trigger |
| --- | --- | --- | --- | --- |
| **GitHub Pages (primary)** | `/Frontend-Project-WorkNest/` (built with `GITHUB_PAGES=true`) | Generated `404.html` client fallback / redirect + service-worker shell fallback | **Not supported** by GitHub Pages (no `vercel.json`/`netlify.toml` headers apply) | `.github/workflows/deploy-pages.yml` on push to `main` or manual `workflow_dispatch` |
| **Vercel (alternative)** | `/` | `vercel.json` rewrite `/(.*)` → `/index.html` | `vercel.json` cache + security headers | Vercel project connected to `main` |
| **Netlify (alternative)** | `/` | `public/_redirects` `/* /index.html 200` | `netlify.toml` headers | Netlify connected to `main` |

All hosting variants build the same application and share one manifest/service-worker implementation; only the Vite base path and the SPA fallback mechanism differ.

## 2. Pre-flight checks

```bash
npm ci
npm run typecheck
npm run lint
npm test                 # 62 unit/component tests across 10 files
npm run test:e2e         # 26 root-base Playwright tests
npm run build
npm run verify:deploy-config                  # 43 root-host checks (Vercel/Netlify + dist)
npm run build:pages                           # Vite base /Frontend-Project-WorkNest/
npm run verify:deploy-config:pages            # 46 GitHub Pages checks
npm run test:e2e:pages                        # 3 GitHub Pages base-path Playwright tests
npm run verify:sw-update                      # 2 root builds: cache replacement + offline reload
npm run verify:sw-update:pages                # same two-build test under /Frontend-Project-WorkNest/
```

`npm run build` (root) is unchanged for local development, Vercel and Netlify. The GitHub Pages build sets Vite base `/Frontend-Project-WorkNest/` via `GITHUB_PAGES=true` (the deployment workflow) or the equivalent `--mode github-pages` used by `npm run build:pages`.

## 3. GitHub Pages (primary)

### How the base path works

- `vite.config.ts` sets `base: '/Frontend-Project-WorkNest/'` only for GitHub Pages builds; Vercel/Netlify/local builds use `/`.
- Vite rewrites built HTML links (`favicon`, `apple-touch-icon`, `manifest`, module script, stylesheet, and the `og:image` / `twitter:image` card path) to the repository base path.
- `src/lib/appPaths.ts` derives the React Router `basename` and asset URLs from `import.meta.env.BASE_URL`; the router architecture (declarative `BrowserRouter` + `<Routes>`) is unchanged.
- `public/manifest.webmanifest` uses relative `id`/`start_url`/`scope` (`./`) and relative icon paths so it resolves inside the project base on GitHub Pages and at `/` on Vercel/Netlify.
- `public/sw.js` is stamped at build time with the active `BASE_PATH` and a deterministic `BUILD_ID`. On GitHub Pages it registers at `/Frontend-Project-WorkNest/sw.js` with scope `/Frontend-Project-WorkNest/`; every shell/precache/runtime-cache URL stays inside that scope. It never registers or answers requests at the root of the shared `aliahasan399.github.io` origin.
- `public/sw.js` navigation handling: network-first, caches the app shell under `${BASE_PATH}index.html`, serves that cached shell for offline navigations and (once installed) for GitHub Pages 404 responses on nested routes so the SPA still renders with HTTP 200.
- `404.html` is generated only for GitHub Pages builds from the built `index.html`: it saves the requested path/query/hash in `sessionStorage` and redirects to the project base; `main.tsx` restores the clean URL with `history.replaceState` before React mounts, then the router renders the nested route.

### GitHub Pages 404-status limitation

GitHub Pages has **no server-side SPA rewrite**. A first direct request or refresh on a nested URL (for example `/Frontend-Project-WorkNest/app/projects/p-web/board`) is answered by GitHub Pages with `404.html` and HTTP status **404**, then client-side code redirects to the base and restores the clean URL. After the service worker is installed it can serve the cached shell for those navigations with HTTP 200, and offline nested-route reloads use the same cached shell. Assets and static files are real files and return `200`. This is a platform limitation, not a broken route; tests allow only this documented `text/html` document fallback 404 and still fail on any asset/API 404.

### GitHub Pages header limitation

GitHub Pages does not support arbitrary custom response headers. The `Cache-Control`, `Service-Worker-Allowed`, and security headers in `vercel.json`/`netlify.toml` **do not apply on GitHub Pages** and are not claimed there. GitHub Pages serves static assets with its own default caching (typically short-lived `Cache-Control`); the service worker's build-stamped cache name and old-cache cleanup handle application updates on activation/reload, and a normal refresh or two may be needed while GitHub Pages' own edge cache expires. Vercel/Netlify keep their header configs for future alternative hosting.

### Repository settings

Pages is enabled via the GitHub API with **Build and deployment → Source: GitHub Actions** (`build_type: workflow`). If this ever needs to be set manually:

**Repository → Settings → Pages → Build and deployment → Source → GitHub Actions.**

No personal access token, Vercel token, or environment variable is required; the workflow uses the GitHub-provided `GITHUB_TOKEN`.

### Deployment workflow

`.github/workflows/deploy-pages.yml`:

- **Triggers:** push to `main`, plus `workflow_dispatch`.
- **Permissions:** `contents: read`, `pages: write`, `id-token: write`.
- **Concurrency:** group `pages`, `cancel-in-progress: false`.
- **Official actions (latest verified releases at implementation time):**
  - `actions/checkout@v7`
  - `actions/setup-node@v7` with Node.js 22 and npm cache
  - `actions/configure-pages@v6`
  - `actions/upload-pages-artifact@v5` (artifact path `dist`)
  - `actions/deploy-pages@v5` (environment `github-pages`)
- **Build job steps:** `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` with `GITHUB_PAGES=true`, `npm run verify:deploy-config:pages`, dist assertions (`index.html`, `404.html`, `sw.js`, `og-cover.png`, `manifest.webmanifest`, base-prefixed assets, stamped `BASE_PATH`, no `__WORKNEST_` placeholders), upload `dist` as the `github-pages` artifact.
- **Deploy job:** `actions/deploy-pages@v5` in the `github-pages` environment; the step output `page_url` is the real deployment URL.

After the PR is merged to `main`, check the workflow run:

```bash
gh run list --workflow "Deploy to GitHub Pages" --limit 3
gh run watch <run-id>
```

### Local GitHub Pages verification

```bash
# Terminal 1: build with the repository base and serve dist/ like GitHub Pages
npm run build:pages
npm run preview:pages          # http://127.0.0.1:4180/Frontend-Project-WorkNest/

# Terminal 2
npm run test:e2e:pages         # builds pages + runs e2e/github-pages.spec.ts
PLAYWRIGHT_BASE_URL=http://127.0.0.1:4180/Frontend-Project-WorkNest/ npx playwright test e2e/production-smoke.spec.ts
node scripts/axe-audit.mjs http://127.0.0.1:4180/Frontend-Project-WorkNest --json docs/phase-5/axe-local.json
npm run verify:sw-update:pages
```

The simulator (`scripts/serve-gh-pages.mjs`) serves `dist/` only under `/Frontend-Project-WorkNest/` and returns `dist/404.html` with HTTP 404 for unknown nested routes, matching GitHub Pages project-site behaviour.

### Live GitHub Pages verification (after deployment)

The live URL is **<https://aliahasan399.github.io/Frontend-Project-WorkNest/>**. Rerun the same checks after any `main` deployment:

```bash
PLAYWRIGHT_BASE_URL="https://aliahasan399.github.io/Frontend-Project-WorkNest/" WORKNEST_HOSTING=github-pages npx playwright test e2e/production-smoke.spec.ts
PLAYWRIGHT_BASE_URL="https://aliahasan399.github.io/Frontend-Project-WorkNest/" npx playwright test --config playwright.pages.config.ts
node scripts/verify-pages-live.mjs "https://aliahasan399.github.io/Frontend-Project-WorkNest/" --json docs/phase-5/live-http-checks.json
node scripts/axe-audit.mjs "https://aliahasan399.github.io/Frontend-Project-WorkNest" --json docs/phase-5/axe-live.json
npx lighthouse "https://aliahasan399.github.io/Frontend-Project-WorkNest/" --only-categories=performance,accessibility,best-practices,seo --output=json --output-path=docs/phase-5/lighthouse-mobile.json --chrome-flags="--headless=new"
npx lighthouse "https://aliahasan399.github.io/Frontend-Project-WorkNest/" --preset=desktop --only-categories=performance,accessibility,best-practices,seo --output=json --output-path=docs/phase-5/lighthouse-desktop.json --chrome-flags="--headless=new"
```

Live checks cover direct nested routes + refresh, the documented GitHub Pages 404 fallback, mobile 390×844 and desktop 1440×900, IndexedDB persistence, BroadcastChannel two-tab sync, PWA manifest/icons, service-worker scope + cache entries inside the base path, offline welcome and nested-route reloads, and HTTP asset/SW/manifest status. GitHub Pages supplies its own default headers (`max-age=600` observed); custom Vercel/Netlify cache and security headers are not claimed on GitHub Pages.

Service-worker **updates on the live site** require two real deployments. The deploy workflow stamps `WORKNEST_BUILD_NONCE=${{ github.sha }}`, so each `main` deployment produces a different `BUILD_ID`/`worknest-shell-<BUILD_ID>` cache even when bundled files are unchanged. Verify the new build id/cache, removal of the old `worknest-shell-*` cache, app load and offline shell after the second deployment; local two-build verification is covered by `npm run verify:sw-update:pages`.

## 4. Cache invalidation & service-worker releases

- Hashed files under `assets/` are immutable build outputs.
- The Vite build (`vite.config.ts` → `stampServiceWorker`) computes a deterministic build id from the base path, emitted HTML, asset names, worker template, pre-cache list and optional `WORKNEST_BUILD_NONCE` (the Pages workflow sets it to the commit SHA), then writes:
  - `BUILD_ID = '<12 hex>'`
  - `BASE_PATH = '/'` or `'/Frontend-Project-WorkNest/'`
  - `CACHE_NAME = worknest-shell-<BUILD_ID>`
  - `PRECACHE_ASSETS = [entry JS/CSS, IndexedDB db chunk]` with base-prefixed URLs
- On a new release the browser fetches the changed `sw.js`, installs a new cache with the new entry assets, calls `skipWaiting()`/`clients.claim()`, and deletes older `worknest-shell-*` caches on activate.
- Lazy route chunks (document editor, whiteboard, mind map, charts, command palette) cache on first online visit; this is documented as an offline limitation.
- `verify:sw-update` / `verify:sw-update:pages` build two versions against one server and assert cache replacement, controller scope/script URL, and offline welcome reload.
- After deploying on Vercel/Netlify, hard-refresh once if a browser still shows the previous HTML; on GitHub Pages the short default cache plus service-worker activation may require a reload for the new worker to control the page.

## 5. Vercel (alternative, unchanged)

### Dashboard

1. Import `Aliahasan399/Frontend-Project-WorkNest` at <https://vercel.com/new>.
2. Framework preset: **Vite**; build command `npm run build`; output directory `dist`; Node.js **22.x**; no environment variables.
3. Deploy from `main`. `vercel.json` is valid JSON (no comments) and provides:
   - SPA rewrite `/(.*)` → `/index.html` (existing files take precedence).
   - Cache headers: `/assets/(.*)` immutable; `/`, `/index.html`, `/sw.js` revalidate; `Service-Worker-Allowed: /`.
   - Security headers: `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`.

### CLI (after user authentication)

```bash
npx vercel          # preview
npx vercel --prod   # production
```

## 6. Netlify (alternative, unchanged)

`netlify.toml` defines build command `npm run build`, publish directory `dist`, Node 22 and the same root-base cache/security headers. `public/_redirects` is copied into `dist/_redirects` with `/* /index.html 200`.

1. **Add new site → Import an existing project** → choose the GitHub repository.
2. Build command `npm run build`; publish directory `dist`.
3. Deploy.

## 7. Rollback

- **GitHub Pages:** revert the offending commit on `main` (or re-run the workflow on a known-good `main` commit); the next successful `Deploy to GitHub Pages` run replaces the Pages artifact. No server-side data migration is needed.
- **Vercel:** Deployments → previous deployment → **Promote to Production** / **Instant Rollback**.
- **Netlify:** Deploys → previous deploy → **Publish deploy**.
- IndexedDB uses `schemaVersion: 1`; invalid stored snapshots are preserved under `recovery:*` keys before seeded data is restored, and users can download/delete recovery/conflict copies in **Settings → Data & privacy**.
- Since the service worker is versioned by build id, rolling back the site produces a new worker cache id on the next visit and removes the newer cache.

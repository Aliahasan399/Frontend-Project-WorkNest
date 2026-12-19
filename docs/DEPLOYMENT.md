# WorkNest Deployment Guide (Vercel & Netlify)

WorkNest is a static single-page application (Vite build → `dist/`). There is **no backend, database server, or runtime environment variable** required. All user data stays in the visitor's browser (IndexedDB + localStorage).

> **Current status (Phase 4):** Deployment was **not executed** from this environment because no Vercel/Netlify CLI or `VERCEL_TOKEN` / `NETLIFY_AUTH_TOKEN` was available. Local production preview (`vite preview`) was verified end-to-end, including SPA deep links, refresh, offline reload and service-worker updates. Live production URL testing remains pending account authorization. Merge PR #1 to `main` first so `main` has the valid `vercel.json`/SW release config, then follow `docs/RELEASE_CHECKLIST.md`.

## 1. Pre-flight checklist

```bash
npm ci
npm run check          # typecheck + lint + 58 unit/component tests + build
npx playwright test    # 25 browser tests (builds and previews locally)
npm run verify:sw-update  # builds v1 + v2, checks cache replacement and offline reload
```

Build output (`dist/`) must contain:

- `index.html` with relative-root `/assets/*` hashed files
- `assets/*` (JS/CSS with content hashes)
- `sw.js` with a stamped 12-char `BUILD_ID` and pre-cache asset list (no `__WORKNEST_*` placeholders)
- `_redirects` (`/* /index.html 200`) for Netlify
- `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`
- `manifest.webmanifest`, `og-cover.png`, `robots.txt`

No secrets or `.env` files exist in this repository.

## 2. Vercel

### Dashboard (recommended)

1. Import `Aliahasan399/Frontend-Project-WorkNest` at <https://vercel.com/new>.
2. Framework preset: **Vite** (auto-detected).
3. Build command: `npm run build`.
4. Output directory: `dist`.
5. Node.js version: **22.x** (matches CI).
6. Deploy. `vercel.json` is valid JSON (no comments) and provides:
   - **SPA rewrite:** `/(.*)` → `/index.html` (Vercel gives existing filesystem files precedence before rewrites, so hashed assets are served normally).
   - **Cache headers:** `/assets/(.*)` → `public, max-age=31536000, immutable`; `/`, `/index.html`, `/sw.js` → `public, max-age=0, must-revalidate`; `Service-Worker-Allowed: /`.
   - **Security headers:** `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`.

### CLI alternative (after `vercel login` or with `VERCEL_TOKEN`)

```bash
npx vercel          # preview deployment
npx vercel --prod   # production deployment
```

## 3. Netlify

`netlify.toml` defines build command `npm run build`, publish directory `dist`, Node 22 and the same cache/security headers. `public/_redirects` is copied into `dist/_redirects` and provides the SPA fallback:

```text
/*    /index.html   200
```

### Dashboard

1. **Add new site → Import an existing project** → choose the GitHub repository.
2. Build command: `npm run build`; publish directory: `dist` (already in `netlify.toml`).
3. Deploy.

### CLI alternative (after `netlify login` or with `NETLIFY_AUTH_TOKEN`)

```bash
npx netlify deploy --build          # draft deploy
npx netlify deploy --build --prod   # production deploy
```

## 4. Cache invalidation & service-worker releases

- Hashed files under `/assets/` are immutable and safe to cache for a year.
- `index.html` and `/sw.js` always revalidate (`max-age=0, must-revalidate`), so a new deploy is picked up on the next visit.
- The Vite build (`vite.config.ts` → `stampServiceWorker`) computes a deterministic build id from the emitted HTML, asset names, worker template and pre-cache list, then writes:
  - `BUILD_ID = '<12 hex>'`
  - `CACHE_NAME = worknest-shell-<BUILD_ID>`
  - `PRECACHE_ASSETS = [entry JS/CSS, IndexedDB db chunk]`
- On a new release, the browser fetches the changed `sw.js`, installs a new cache with the new entry assets, calls `skipWaiting()`/`clients.claim()`, and deletes older `worknest-shell-*` caches on activate.
- Lazy route chunks (document editor, whiteboard, mind map, charts, command palette) still cache on first online visit; this is documented as an offline limitation.
- Verify locally with `npm run verify:sw-update` (builds two versions against one preview server and checks cache replacement + offline reload).

After deploying, hard-refresh once if a browser still shows the previous HTML; the service worker update takes effect on the next reload.

## 5. Post-deploy verification checklist

Replace `<URL>` with the real deployment URL (never commit a guessed URL).

1. **Automated production smoke** (runs against the deployed URL, no local preview server):

   PowerShell:

   ```powershell
   $env:PLAYWRIGHT_BASE_URL = "https://<your-domain>"
   npx playwright test e2e/production-smoke.spec.ts
   ```

   Bash:

   ```bash
   PLAYWRIGHT_BASE_URL="https://<your-domain>" npx playwright test e2e/production-smoke.spec.ts
   ```

   The spec covers fresh-profile onboarding, metadata/static assets, signed-out deep link guard, workspace switching, Projects, Kanban + task drawer, direct reload on nested routes, Documents editor + reload, Whiteboard + reload, Mind map + reload, Calendar, Focus (start/pause/reset), Habits, Notifications drawer, Settings persistence, mobile navigation/no overflow, console errors, failed requests, HTTP ≥400 responses, and returning-profile persistence.

2. **Manual checks**
   - Open `/app/projects/p-web/board`, `/app/documents/doc-web-brief`, `/app/whiteboards/wb-homepage`, `/app/mindmaps/mm-site` directly and refresh each.
   - Check response headers for `/assets/*`, `/`, `/sw.js`.
   - Open DevTools → Application → Service Workers and confirm `worknest-shell-<BUILD_ID>`; go offline and reload `/` and `/app`.
   - Confirm `/robots.txt`, `/manifest.webmanifest`, `/og-cover.png` return 200 and social preview tools render the PNG card.
   - Update `og:image`/`og:url` in `index.html` to absolute production URLs if scrapers require them.

3. **Audits against the deployed URL**

   ```bash
   npx lighthouse https://<your-domain> --preset=desktop --output=json --output-path=docs/phase-3/lighthouse-desktop.json
   node scripts/axe-audit.mjs https://<your-domain>
   ```

   `scripts/axe-audit.mjs` accepts a base URL argument. Lighthouse on production should be run on an idle machine; local Phase 3 results are in `docs/phase-3/`.

## 6. Rollback

- **Vercel:** Deployments → select previous deployment → **Promote to Production** / **Instant Rollback**.
- **Netlify:** Deploys → select previous deploy → **Publish deploy**.
- No server-side data migration is needed. IndexedDB uses `schemaVersion: 1`; invalid stored snapshots are preserved under `recovery:*` keys before seeded data is restored, and users can download/delete recovery/conflict copies in **Settings → Data & privacy**.
- Since the service worker is versioned by build id, rolling back the site produces a new worker cache id on the next visit and removes the newer cache.

import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** Project-site base path on GitHub Pages: https://<user>.github.io/Frontend-Project-WorkNest/ */
const GITHUB_PAGES_BASE_PATH = '/Frontend-Project-WorkNest/'

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Stamps the copied service worker with a deterministic build id derived from the
 * emitted HTML, asset names and worker template. Each release gets a new cache name,
 * so browsers install the updated worker and activate deletes older shell caches.
 * The same step writes the active base path so every cached/precached URL stays
 * inside the repository scope (or root for Vercel/Netlify builds).
 */
function stampServiceWorker(basePath: string) {
  return {
    name: 'worknest-stamp-service-worker',
    apply: 'build' as const,
    closeBundle() {
      const rootDir = fileURLToPath(new URL('.', import.meta.url))
      const distDir = resolve(rootDir, 'dist')
      const swPath = resolve(distDir, 'sw.js')
      const htmlPath = resolve(distDir, 'index.html')
      if (!existsSync(swPath) || !existsSync(htmlPath)) return
      const assetsDir = resolve(distDir, 'assets')
      const assets = existsSync(assetsDir)
        ? readdirSync(assetsDir)
            .filter((name) => /\.(js|css)$/.test(name))
            .sort()
        : []
      const swSource = readFileSync(swPath, 'utf8')
      const htmlSource = readFileSync(htmlPath, 'utf8')
      const precache = new Set<string>()
      const assetPattern = new RegExp(
        `(?:src|href)="(${escapeRegExp(basePath)}assets/[^"]+\\.(?:js|css))"`,
        'g',
      )
      for (const match of htmlSource.matchAll(assetPattern)) {
        precache.add(match[1])
      }
      // Keep the on-demand IndexedDB chunk in the shell so hydration works offline too.
      const dbChunk = assets.find((name) => /^db-.*\.js$/.test(name))
      if (dbChunk) precache.add(`${basePath}assets/${dbChunk}`)
      const precacheList = [...precache].sort()
      const hash = createHash('sha256')
      hash.update(basePath)
      hash.update(swSource)
      hash.update(htmlSource)
      for (const asset of assets) hash.update(asset)
      hash.update(JSON.stringify(precacheList))
      if (process.env.WORKNEST_BUILD_NONCE) hash.update(process.env.WORKNEST_BUILD_NONCE)
      const buildId = hash.digest('hex').slice(0, 12)
      writeFileSync(
        swPath,
        swSource
          .replaceAll('__WORKNEST_BUILD_ID__', buildId)
          .replaceAll('__WORKNEST_BASE_PATH__', basePath)
          .replace('/* @__WORKNEST_PRECACHE__ */ []', JSON.stringify(precacheList)),
        'utf8',
      )
    },
  }
}

/**
 * GitHub Pages has no SPA rewrite. Emit a 404.html copy of the built shell that stores
 * the requested route and redirects to the project base so the client router can
 * restore the clean URL. The original request still returns HTTP 404 (a Pages
 * platform limitation); Vercel/Netlify builds keep their server-side rewrites and
 * do not get this file.
 */
function githubPagesSpaFallback(basePath: string) {
  return {
    name: 'worknest-github-pages-spa-fallback',
    apply: 'build' as const,
    closeBundle() {
      if (basePath === '/') return
      const rootDir = fileURLToPath(new URL('.', import.meta.url))
      const distDir = resolve(rootDir, 'dist')
      const htmlPath = resolve(distDir, 'index.html')
      if (!existsSync(htmlPath)) return
      const html = readFileSync(htmlPath, 'utf8')
      const script = `    <script>
      // GitHub Pages 404 fallback: keep the requested route across the redirect to the project base.
      ;(function () {
        var base = ${JSON.stringify(basePath)}
        var path = window.location.pathname
        if (path.indexOf(base) !== 0) return
        var route = path.slice(base.length - 1) + window.location.search + window.location.hash
        if (route.charAt(0) !== '/' || route.charAt(1) === '/') return
        try {
          window.sessionStorage.setItem('worknest:gh-pages-redirect', route)
        } catch (error) {}
        window.location.replace(base)
      })()
    </script>
`
      writeFileSync(resolve(distDir, '404.html'), html.replace('</head>', `${script}  </head>`), 'utf8')
    },
  }
}

export default defineConfig(({ mode }) => {
  const isGitHubPages = process.env.GITHUB_PAGES === 'true' || mode === 'github-pages'
  const basePath = isGitHubPages ? GITHUB_PAGES_BASE_PATH : '/'

  return {
    base: basePath,
    plugins: [
      react(),
      tailwindcss(),
      stampServiceWorker(basePath),
      githubPagesSpaFallback(basePath),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      strictPort: true,
    },
    preview: {
      port: 4173,
      strictPort: true,
    },
    build: {
      target: 'es2022',
      sourcemap: false,
    },
  }
})

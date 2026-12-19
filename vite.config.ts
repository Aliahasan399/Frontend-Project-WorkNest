import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/**
 * Stamps the copied service worker with a deterministic build id derived from the
 * emitted HTML, asset names and worker template. Each release gets a new cache name,
 * so browsers install the updated worker and activate deletes older shell caches.
 */
function stampServiceWorker() {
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
      for (const match of htmlSource.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)) {
        precache.add(match[1])
      }
      // Keep the on-demand IndexedDB chunk in the shell so hydration works offline too.
      const dbChunk = assets.find((name) => /^db-.*\.js$/.test(name))
      if (dbChunk) precache.add(`/assets/${dbChunk}`)
      const precacheList = [...precache].sort()
      const hash = createHash('sha256')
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
          .replace('/* @__WORKNEST_PRECACHE__ */ []', JSON.stringify(precacheList)),
        'utf8',
      )
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), stampServiceWorker()],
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
})

// Verifies the live GitHub Pages deployment: base URL, nested-route 404 fallback,
// service worker, manifest, icons, OG card and base-prefixed built assets.
// Usage: node scripts/verify-pages-live.mjs [baseUrl] [--json path]
import { writeFile } from 'node:fs/promises'

const rawArg = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'https://aliahasan399.github.io/Frontend-Project-WorkNest/'
const baseUrl = rawArg.endsWith('/') ? rawArg : `${rawArg}/`
const base = new URL(baseUrl)
const basePath = base.pathname.replace(/\/$/, '')
const jsonFlag = process.argv.indexOf('--json')
const jsonPath = jsonFlag >= 0 ? process.argv[jsonFlag + 1] : null

const results = []

async function probe(label, path, expectedStatus = 200) {
  const url = new URL(path.startsWith('/') ? path : `/${path}`, base.origin).href
  const response = await fetch(url, { redirect: 'manual' })
  const headers = Object.fromEntries(response.headers.entries())
  const contentType = headers['content-type'] ?? ''
  const body = contentType.includes('html') ? await response.text() : ''
  results.push({
    label,
    url,
    expectedStatus,
    status: response.status,
    ok: response.status === expectedStatus,
    contentType,
    cacheControl: headers['cache-control'] ?? null,
    xContentTypeOptions: headers['x-content-type-options'] ?? null,
    referrerPolicy: headers['referrer-policy'] ?? null,
    xFrameOptions: headers['x-frame-options'] ?? null,
    permissionsPolicy: headers['permissions-policy'] ?? null,
    serviceWorkerAllowed: headers['service-worker-allowed'] ?? null,
    bodySnippet: body.replace(/\s+/g, ' ').slice(0, 220),
  })
  return { response, body }
}

const { body: html } = await probe('base', `${basePath}/`)
const assetRefs = [...html.matchAll(/(?:src|href)="([^"]*assets\/[^"]+\.(?:js|css))"/g)].map((match) => match[1])
for (const asset of assetRefs.slice(0, 4)) {
  await probe(`asset ${asset.split('/').pop()}`, asset)
}

await probe('nested route (GitHub Pages 404 fallback)', `${basePath}/app/projects/p-web/board`, 404)
await probe('service worker', `${basePath}/sw.js`)
await probe('manifest', `${basePath}/manifest.webmanifest`)
await probe('favicon', `${basePath}/favicon.svg`)
await probe('OG cover', `${basePath}/og-cover.png`)
await probe('robots', `${basePath}/robots.txt`)

const summary = {
  baseUrl,
  basePath,
  checkedAt: new Date().toISOString(),
  total: results.length,
  passed: results.filter((result) => result.ok).length,
  failed: results.filter((result) => !result.ok).map((result) => ({ label: result.label, url: result.url, expectedStatus: result.expectedStatus, status: result.status })),
  results,
}

console.log(JSON.stringify(summary, null, 2))
if (jsonPath) await writeFile(jsonPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8')
process.exitCode = summary.failed.length > 0 ? 1 : 0

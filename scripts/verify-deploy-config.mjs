// Validates deployment configuration and built dist/ output for Vercel + Netlify
// (root base) and GitHub Pages (project base /Frontend-Project-WorkNest/).
// Usage:
//   npm run build && npm run verify:deploy-config
//   npm run build:pages && npm run verify:deploy-config:pages
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

const pagesMode = process.argv.includes('--pages') || process.env.GITHUB_PAGES === 'true'
const basePath = pagesMode ? '/Frontend-Project-WorkNest/' : '/'
const CANONICAL_SITE_URL = 'https://aliahasan399.github.io/Frontend-Project-WorkNest/'
const CANONICAL_OG_IMAGE = `${CANONICAL_SITE_URL}og-cover.png`

const failures = []
const checks = []

function check(label, condition, detail = '') {
  if (condition) {
    checks.push(`PASS  ${label}`)
  } else {
    failures.push(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`)
  }
}

function read(path) {
  return readFileSync(resolve(path), 'utf8')
}

function distFileForUrl(urlPath) {
  if (!urlPath.startsWith(basePath)) return null
  const relative = urlPath.slice(basePath.length)
  return resolve('dist', relative === '' ? 'index.html' : relative)
}

function urlPathFromReference(reference, documentUrl = 'https://example.invalid/') {
  try {
    return new URL(reference, documentUrl).pathname
  } catch {
    return null
  }
}

// 1. Vercel config (valid JSON + rewrites + cache/security headers)
let vercel
try {
  vercel = JSON.parse(read('vercel.json'))
  check('vercel.json is valid JSON', true)
} catch (error) {
  check('vercel.json is valid JSON', false, String(error))
  vercel = null
}

if (vercel) {
  const rewrites = vercel.rewrites ?? []
  check(
    'SPA catch-all rewrite to /index.html',
    rewrites.some((rule) => rule.source === '/(.*)' && rule.destination === '/index.html'),
    JSON.stringify(rewrites),
  )
  const headerRules = Array.isArray(vercel.headers) ? vercel.headers : []
  const headersFor = (source) =>
    Object.fromEntries(
      (headerRules.find((rule) => rule.source === source)?.headers ?? []).map((header) => [
        header.key.toLowerCase(),
        header.value,
      ]),
    )
  check(
    '/assets/* immutable cache header',
    /max-age=31536000/.test(headersFor('/assets/(.*)')['cache-control'] ?? '') &&
      /immutable/.test(headersFor('/assets/(.*)')['cache-control'] ?? ''),
    JSON.stringify(headersFor('/assets/(.*)')),
  )
  const swHeaders = headersFor('/sw.js')
  check(
    '/sw.js revalidation + Service-Worker-Allowed',
    /must-revalidate|no-cache|max-age=0/.test(swHeaders['cache-control'] ?? '') && swHeaders['service-worker-allowed'] === '/',
    JSON.stringify(swHeaders),
  )
  check(
    '/ shell revalidation header',
    /must-revalidate|no-cache|max-age=0/.test(headersFor('/')['cache-control'] ?? ''),
    JSON.stringify(headersFor('/')),
  )
  check(
    '/index.html revalidation header',
    /must-revalidate|no-cache|max-age=0/.test(headersFor('/index.html')['cache-control'] ?? ''),
    JSON.stringify(headersFor('/index.html')),
  )
  const globalHeaders = headersFor('/(.*)')
  check('security headers on /*', globalHeaders['x-content-type-options'] === 'nosniff' && globalHeaders['x-frame-options'] === 'DENY' && Boolean(globalHeaders['referrer-policy']) && Boolean(globalHeaders['permissions-policy']), JSON.stringify(globalHeaders))
}

// 2. Netlify SPA fallback + header config
check('public/_redirects exists', existsSync(resolve('public/_redirects')))
if (existsSync(resolve('public/_redirects'))) {
  check(
    'public/_redirects SPA fallback rule',
    /^\/\*\s+\/index\.html\s+200\s*$/m.test(read('public/_redirects')),
    read('public/_redirects').trim(),
  )
}
check('netlify.toml exists', existsSync(resolve('netlify.toml')))
if (existsSync(resolve('netlify.toml'))) {
  const netlify = read('netlify.toml')
  check('netlify build command + publish dir', /command\s*=\s*"npm run build"/.test(netlify) && /publish\s*=\s*"dist"/.test(netlify))
  check('netlify asset + SW cache headers', /max-age=31536000/.test(netlify) && /Service-Worker-Allowed/.test(netlify))
}

// 3. Built dist output
const requiredDist = [
  'dist/index.html',
  'dist/_redirects',
  'dist/favicon.svg',
  'dist/apple-touch-icon.png',
  'dist/icon-192.png',
  'dist/icon-512.png',
  'dist/icon-maskable-512.png',
  'dist/og-cover.png',
  'dist/manifest.webmanifest',
  'dist/robots.txt',
  'dist/sw.js',
]
for (const file of requiredDist) check(`built ${file}`, existsSync(resolve(file)) && statSync(resolve(file)).size > 0)

const fallbackPath = resolve('dist/404.html')
if (pagesMode) {
  check('GitHub Pages built dist/404.html', existsSync(fallbackPath) && statSync(fallbackPath).size > 0)
  if (existsSync(fallbackPath)) {
    const fallback = read('dist/404.html')
    check(
      '404.html stores the original route for the project base',
      fallback.includes("sessionStorage.setItem('worknest:gh-pages-redirect'") &&
        fallback.includes(`var base = ${JSON.stringify(basePath)}`),
    )
    const fallbackRefs = [...fallback.matchAll(/(?:src|href)="([^"]*assets\/[^"]+\.(?:js|css))"/g)].map((match) => match[1])
    check(
      '404.html loads base-prefixed assets only',
      fallbackRefs.some((ref) => ref.endsWith('.js')) &&
        fallbackRefs.every((ref) => ref.startsWith(`${basePath}assets/`)) &&
        !/(?:src|href)="\/assets\//.test(fallback),
      JSON.stringify(fallbackRefs),
    )
  }
} else {
  check('root build does not emit GitHub Pages 404 fallback', !existsSync(fallbackPath))
}

// 4. Metadata + manifest links resolve to real build files
const indexHtml = existsSync(resolve('dist/index.html')) ? read('dist/index.html') : ''
const assetRefs = [...indexHtml.matchAll(/(?:src|href)="([^"]*assets\/[^"]+\.(?:js|css))"/g)].map((match) => match[1])
check(`dist/index.html uses base-prefixed assets (${basePath})`, assetRefs.length > 0 && assetRefs.every((ref) => ref.startsWith(`${basePath}assets/`)), JSON.stringify(assetRefs.slice(0, 3)))
check('dist/index.html has built module script', assetRefs.some((ref) => ref.endsWith('.js')))
check(
  'all index.html asset refs exist in dist',
  assetRefs.length > 0 &&
    assetRefs.every((ref) => {
      const file = distFileForUrl(ref)
      return Boolean(file) && existsSync(file)
    }),
)
if (pagesMode) {
  check('no root-relative /assets refs remain in index.html', !/(?:src|href)="\/assets\//.test(indexHtml))
}
check(
  'favicon linked with base path',
  new RegExp(`<link\\s+rel="icon"[^>]+href="${basePath}favicon\\.svg"`).test(indexHtml),
)
check('manifest linked from index.html with base path', indexHtml.includes(`<link rel="manifest" href="${basePath}manifest.webmanifest"`))
check('apple touch icon linked with base path', indexHtml.includes(`rel="apple-touch-icon" href="${basePath}apple-touch-icon.png"`))

const ogImage = /<meta\s+property="og:image"\s+content="([^"]+)"/.exec(indexHtml)?.[1] ?? ''
const ogImagePath = urlPathFromReference(ogImage)
const ogImageIsCanonical = /^https?:\/\//.test(ogImage) && ogImage === CANONICAL_OG_IMAGE
const ogImageInBuild =
  !/^https?:\/\//.test(ogImage) &&
  ogImagePath === `${basePath}og-cover.png` &&
  Boolean(distFileForUrl(ogImagePath)) &&
  existsSync(distFileForUrl(ogImagePath))
check(
  'Open Graph image is the canonical production card or resolves inside base path',
  /\.png$/.test(ogImage) && (ogImageIsCanonical || ogImageInBuild),
  ogImage,
)
const twitterImage = /<meta\s+name="twitter:image"\s+content="([^"]+)"/.exec(indexHtml)?.[1] ?? ''
const twitterImagePath = urlPathFromReference(twitterImage)
const twitterIsCanonical = /^https?:\/\//.test(twitterImage) && twitterImage === CANONICAL_OG_IMAGE
const twitterInBuild =
  !/^https?:\/\//.test(twitterImage) &&
  twitterImagePath === `${basePath}og-cover.png` &&
  Boolean(distFileForUrl(twitterImagePath)) &&
  existsSync(distFileForUrl(twitterImagePath))
check(
  'Twitter image is the canonical production card or resolves inside base path',
  /\.png$/.test(twitterImage) && (twitterIsCanonical || twitterInBuild),
  twitterImage,
)
const ogUrl = /<meta\s+property="og:url"\s+content="([^"]+)"/.exec(indexHtml)?.[1]
if (ogUrl) {
  check('og:url is the canonical production URL', ogUrl === CANONICAL_SITE_URL, ogUrl)
}

if (existsSync(resolve('dist/manifest.webmanifest'))) {
  try {
    const manifest = JSON.parse(read('dist/manifest.webmanifest'))
    const manifestUrl = `https://example.invalid${basePath}manifest.webmanifest`
    const startPath = urlPathFromReference(manifest.start_url, manifestUrl)
    const scopePath = urlPathFromReference(manifest.scope, manifestUrl)
    const idPath = urlPathFromReference(manifest.id, manifestUrl)
    check(
      'manifest is valid JSON with standalone display and base-relative start/scope/id',
      manifest.display === 'standalone' &&
        ['/', './'].includes(manifest.start_url) &&
        ['/', './'].includes(manifest.scope) &&
        ['/', './'].includes(manifest.id) &&
        startPath === basePath &&
        scopePath === basePath &&
        idPath === basePath,
      JSON.stringify({ start_url: manifest.start_url, scope: manifest.scope, id: manifest.id }),
    )
    const icons = Array.isArray(manifest.icons) ? manifest.icons : []
    check('manifest has 192 + 512 PNG icons', icons.some((icon) => icon.sizes === '192x192' && icon.type === 'image/png') && icons.some((icon) => icon.sizes === '512x512' && icon.type === 'image/png'))
    check(
      'all manifest icons resolve inside base path and exist in dist',
      icons.length > 0 &&
        icons.every((icon) => {
          const iconPath = urlPathFromReference(icon.src, manifestUrl)
          const file = iconPath ? distFileForUrl(iconPath) : null
          return Boolean(file) && existsSync(file)
        }),
      JSON.stringify(icons.map((icon) => icon.src)),
    )
  } catch (error) {
    check('manifest is valid JSON', false, String(error))
  }
}

// 5. Service worker stamping + base scope + precache integrity
if (existsSync(resolve('dist/sw.js'))) {
  const sw = read('dist/sw.js')
  const buildId = /const BUILD_ID = '([a-f0-9]{12})'/.exec(sw)?.[1]
  check('dist/sw.js has stamped 12-char BUILD_ID', Boolean(buildId), buildId ?? 'missing')
  check('dist/sw.js has no un-stamped placeholders', !sw.includes('__WORKNEST_'))
  check(`dist/sw.js is stamped with base path ${basePath}`, sw.includes(`const BASE_PATH = '${basePath}'`))
  check('dist/sw.js deletes older worknest-shell-* caches', sw.includes("key.startsWith('worknest-shell-')") && sw.includes('caches.delete(key)'))
  const appShellBlock = /const APP_SHELL = \[([\s\S]*?)\n\]/.exec(sw)?.[1] ?? ''
  check(
    'service worker APP_SHELL stays inside the base path',
    appShellBlock.includes('BASE_PATH') &&
      appShellBlock.includes('INDEX_URL') &&
      !/['"]\/(?!\$\{)/.test(appShellBlock) &&
      appShellBlock.includes('${BASE_PATH}manifest.webmanifest') &&
      appShellBlock.includes('${BASE_PATH}favicon.svg'),
    appShellBlock.replace(/\s+/g, ' ').slice(0, 180),
  )
  const precacheMatch = /const PRECACHE_ASSETS = (\[[^\n]*\])/.exec(sw)
  let precache = []
  try {
    precache = precacheMatch ? JSON.parse(precacheMatch[1]) : []
  } catch {
    precache = []
  }
  check(
    'dist/sw.js pre-caches entry JS/CSS + DB chunk',
    precache.length >= 2 &&
      precache.some((p) => p.endsWith('.js')) &&
      precache.some((p) => p.endsWith('.css')) &&
      precache.some((p) => /\/db-[^/]+\.js$/.test(p)),
    JSON.stringify(precache),
  )
  check('all pre-cache URLs stay inside base path', precache.length > 0 && precache.every((p) => p.startsWith(`${basePath}assets/`)), JSON.stringify(precache))
  check(
    'all pre-cached assets exist in dist',
    precache.length > 0 &&
      precache.every((p) => {
        const file = distFileForUrl(p)
        return Boolean(file) && existsSync(file)
      }),
  )
}

for (const line of checks) console.log(line)
for (const line of failures) console.log(line)
console.log(
  `\nDeploy config checks (${pagesMode ? `GitHub Pages base ${basePath}` : 'root base /'}): ${checks.length} passed, ${failures.length} failed.`,
)
process.exitCode = failures.length > 0 ? 1 : 0

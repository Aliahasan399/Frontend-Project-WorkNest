// Validates deployment configuration and the built dist/ output for Vercel + Netlify.
// Usage: npm run build && npm run verify:deploy-config
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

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

// 4. Metadata + manifest links resolve to real build files
const indexHtml = existsSync(resolve('dist/index.html')) ? read('dist/index.html') : ''
const assetRefs = [...indexHtml.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((match) => match[1])
check('dist/index.html has built module script', assetRefs.some((ref) => ref.endsWith('.js')))
check('all index.html asset refs exist in dist', assetRefs.length > 0 && assetRefs.every((ref) => existsSync(resolve('dist', `.${ref}`))))
const ogImage = /<meta\s+property="og:image"\s+content="([^"]+)"/.exec(indexHtml)?.[1] ?? ''
check('Open Graph image is a PNG file in dist', /\.png$/.test(ogImage) && existsSync(resolve('dist', `.${ogImage}`)), ogImage)
check('manifest linked from index.html', /<link\s+rel="manifest"\s+href="\/manifest\.webmanifest"/.test(indexHtml))
check('apple touch icon linked', /rel="apple-touch-icon"\s+href="\/apple-touch-icon\.png"/.test(indexHtml))

if (existsSync(resolve('dist/manifest.webmanifest'))) {
  try {
    const manifest = JSON.parse(read('dist/manifest.webmanifest'))
    check('manifest is valid JSON with standalone display', manifest.display === 'standalone' && manifest.start_url === '/')
    const icons = Array.isArray(manifest.icons) ? manifest.icons : []
    check('manifest has 192 + 512 PNG icons', icons.some((icon) => icon.sizes === '192x192' && icon.type === 'image/png') && icons.some((icon) => icon.sizes === '512x512' && icon.type === 'image/png'))
    check('all manifest icons exist in dist', icons.length > 0 && icons.every((icon) => existsSync(resolve('dist', `.${icon.src}`))))
  } catch (error) {
    check('manifest is valid JSON', false, String(error))
  }
}

// 5. Service worker stamping + precache integrity
if (existsSync(resolve('dist/sw.js'))) {
  const sw = read('dist/sw.js')
  const buildId = /const BUILD_ID = '([a-f0-9]{12})'/.exec(sw)?.[1]
  check('dist/sw.js has stamped 12-char BUILD_ID', Boolean(buildId), buildId ?? 'missing')
  check('dist/sw.js has no un-stamped placeholders', !sw.includes('__WORKNEST_'))
  check('dist/sw.js deletes older worknest-shell-* caches', sw.includes("key.startsWith('worknest-shell-')") && sw.includes('caches.delete(key)'))
  const precacheMatch = /const PRECACHE_ASSETS = (\[[^\n]*\])/.exec(sw)
  let precache = []
  try {
    precache = precacheMatch ? JSON.parse(precacheMatch[1]) : []
  } catch {
    precache = []
  }
  check('dist/sw.js pre-caches entry JS/CSS + DB chunk', precache.length >= 2 && precache.some((p) => p.endsWith('.js')) && precache.some((p) => p.endsWith('.css')), JSON.stringify(precache))
  check('all pre-cached assets exist in dist', precache.every((p) => existsSync(resolve('dist', `.${p}`))))
  check('precache includes on-demand DB chunk', precache.some((p) => /\/db-[^/]+\.js$/.test(p)))
}

for (const line of checks) console.log(line)
for (const line of failures) console.log(line)
console.log(`\nDeploy config checks: ${checks.length} passed, ${failures.length} failed.`)
process.exitCode = failures.length > 0 ? 1 : 0

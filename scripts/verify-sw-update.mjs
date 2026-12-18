// Verifies real service-worker replacement: build v1, load it, rebuild with a new
// build id against the same preview server, update the registration, confirm the old
// cache is removed and the app shell still loads offline.
// Usage: npm run verify:sw-update
import { execSync, spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'

const port = 4183
const baseUrl = `http://127.0.0.1:${port}`

function build(extraEnv = {}) {
  execSync('npm run build', {
    stdio: 'pipe',
    env: { ...process.env, ...extraEnv },
  })
}

function readBuildId() {
  const source = readFileSync('dist/sw.js', 'utf8')
  const match = /const BUILD_ID = '([a-f0-9]{12})'/.exec(source)
  if (!match) throw new Error('dist/sw.js is missing a stamped build id')
  return match[1]
}

async function waitForServer(url) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      // server still starting
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 250))
  }
  throw new Error(`Preview server did not start at ${url}`)
}

build()
const firstBuildId = readBuildId()
const viteBin = resolve('node_modules/vite/bin/vite.js')
if (!existsSync(viteBin)) throw new Error('Vite CLI not found')

const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(port)], {
  stdio: 'ignore',
})

let browser
try {
  await waitForServer(baseUrl)
  browser = await chromium.launch()
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto(`${baseUrl}/`)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 15_000 })
  const firstCache = `worknest-shell-${firstBuildId}`
  await page.waitForFunction(async (expected) => (await caches.keys()).includes(expected), firstCache, {
    timeout: 15_000,
  })

  build({ WORKNEST_BUILD_NONCE: 'verify-sw-update-v2' })
  const secondBuildId = readBuildId()
  if (secondBuildId === firstBuildId) throw new Error('Second build reused the first cache version')

  const controllerChanged = page.evaluate(
    () =>
      new Promise((resolve) => {
        const timer = setTimeout(() => resolve(false), 10_000)
        navigator.serviceWorker.addEventListener(
          'controllerchange',
          () => {
            clearTimeout(timer)
            resolve(true)
          },
          { once: true },
        )
      }),
  )
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration()
    if (!registration) throw new Error('No service worker registration')
    await registration.update()
  })
  const secondCache = `worknest-shell-${secondBuildId}`
  await page.waitForFunction(
    async ({ oldKey, newKey }) => {
      const shellKeys = (await caches.keys()).filter((key) => key.startsWith('worknest-shell-'))
      return shellKeys.length === 1 && shellKeys[0] === newKey && !shellKeys.includes(oldKey)
    },
    { oldKey: firstCache, newKey: secondCache },
    { timeout: 20_000 },
  )
  const changed = await controllerChanged
  await page.waitForTimeout(400)

  // One online reload after the update lets the new worker control the navigation.
  await page.reload({ waitUntil: 'load' })
  await page.getByRole('heading', { name: /Pick a profile/ }).waitFor({ timeout: 15_000 })
  await page.waitForTimeout(500)

  const cacheKeysAfterUpdate = await page.evaluate(() => caches.keys())
  const cacheEntries = await page.evaluate(async () => {
    const output = {}
    for (const key of await caches.keys()) {
      const cache = await caches.open(key)
      output[key] = (await cache.keys()).map((request) => new URL(request.url).pathname)
    }
    return output
  })
  const controllerUrl = await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? null)
  const consoleErrors = []
  const failedRequests = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 200))
  })
  page.on('requestfailed', (request) => failedRequests.push(`${request.url()} ${request.failure()?.errorText ?? ''}`))

  await context.setOffline(true)
  let offlineReload = false
  try {
    await page.reload({ waitUntil: 'load' })
    await page.getByRole('heading', { name: /Pick a profile/ }).waitFor({ timeout: 15_000 })
    offlineReload = true
  } catch (error) {
    console.error(
      JSON.stringify(
        {
          controllerChanged: changed,
          cacheKeysAfterUpdate,
          cacheEntries,
          controllerUrl,
          pageUrl: page.url(),
          bodyText: (await page.locator('body').innerText().catch(() => '')).slice(0, 300),
          consoleErrors,
          failedRequests,
          error: String(error).slice(0, 300),
        },
        null,
        2,
      ),
    )
    throw error
  } finally {
    await context.setOffline(false)
  }

  console.log(
    JSON.stringify(
      {
        firstCache,
        secondCache,
        cacheKeysAfterUpdate,
        controllerUrl,
        offlineReload,
      },
      null,
      2,
    ),
  )
} finally {
  if (browser) await browser.close()
  server.kill()
  // Restore the normal deterministic build in dist/ without the test nonce.
  build()
}

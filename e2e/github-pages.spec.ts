import { test, expect, type Page } from '@playwright/test'

const APP_BASE_PATH = '/Frontend-Project-WorkNest/'
const APP_BASE_NO_SLASH = '/Frontend-Project-WorkNest'

function appPath(path = '/'): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${APP_BASE_NO_SLASH}${normalized === '/' ? '/' : normalized}`
}

const FONT_PATH = /\.(woff2?|ttf|otf)(?:\?.*)?$/i

function isIgnorableFailedRequest(request: { url(): string; failure(): { errorText?: string } | null }): boolean {
  if (request.url().endsWith('/favicon.ico')) return true
  // The browser can abort an in-flight `font-display: optional` webfont when a
  // navigation replaces the document; that is benign, not a broken asset.
  return request.failure()?.errorText === 'net::ERR_ABORTED' && FONT_PATH.test(new URL(request.url()).pathname)
}

async function enterAsAlex(page: Page) {
  await page.goto(appPath('/'))
  await page.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
  await page.waitForURL('**/app')
  const skip = page.getByRole('button', { name: 'Skip tour' })
  await skip.waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined)
  if (await skip.isVisible().catch(() => false)) await skip.click()
  await expect(page.locator('main h1')).toContainText('Alex')
}

async function waitForServiceWorkerControl(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 15_000 })
}

test.describe('GitHub Pages deployment (project site under /Frontend-Project-WorkNest/)', () => {
  test('base path, metadata, PWA manifest/icons, asset requests and scoped service worker cache', async ({ page }) => {
    test.setTimeout(120_000)
    const consoleErrors: string[] = []
    const failedRequests: string[] = []
    const badResponses: string[] = []
    const sameOriginRequests: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 300))
    })
    page.on('pageerror', (error) => consoleErrors.push(`PAGEERROR ${error.message.slice(0, 300)}`))
    page.on('requestfailed', (request) => {
      if (!isIgnorableFailedRequest(request)) {
        failedRequests.push(`${request.method()} ${request.url()} ${request.failure()?.errorText ?? ''}`)
      }
    })
    page.on('response', (response) => {
      if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) {
        badResponses.push(`${response.status()} ${response.url()}`)
      }
    })
    page.on('request', (request) => {
      if (/^https?:/.test(request.url())) sameOriginRequests.push(request.url())
    })

    await page.goto(appPath('/'))
    await expect(page.getByRole('heading', { name: /Pick a profile/ })).toBeVisible()
    const origin = new URL(page.url()).origin
    expect(new URL(page.url()).pathname).toBe(APP_BASE_PATH)

    // Every same-origin request stays inside the repository base path (no root /assets).
    const escapedRequests = sameOriginRequests
      .filter((url) => new URL(url).origin === origin)
      .map((url) => new URL(url).pathname)
      .filter((pathname) => !pathname.startsWith(APP_BASE_PATH) && pathname !== '/favicon.ico')
    expect(escapedRequests, `requests outside ${APP_BASE_PATH}`).toEqual([])

    // HTML metadata is base-prefixed by Vite.
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', `${APP_BASE_PATH}manifest.webmanifest`)
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', `${APP_BASE_PATH}apple-touch-icon.png`)
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', `${APP_BASE_PATH}favicon.svg`)
    const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content')
    expect(new URL(ogImage!, origin).pathname).toBe(`${APP_BASE_PATH}og-cover.png`)
    const twitterImage = await page.locator('meta[name="twitter:image"]').getAttribute('content')
    expect(new URL(twitterImage!, origin).pathname).toBe(`${APP_BASE_PATH}og-cover.png`)

    const staticAssets = [
      'manifest.webmanifest',
      'og-cover.png',
      'favicon.svg',
      'robots.txt',
      'icon-192.png',
      'icon-512.png',
      'icon-maskable-512.png',
      'apple-touch-icon.png',
      'sw.js',
    ]
    for (const asset of staticAssets) {
      const response = await page.request.get(appPath(`/${asset}`))
      expect(response.status(), `asset ${asset}`).toBe(200)
    }

    // Manifest resolves its start_url/scope/id/icons within the project base.
    const manifestResponse = await page.request.get(appPath('/manifest.webmanifest'))
    const manifest = await manifestResponse.json()
    const manifestUrl = manifestResponse.url()
    expect(manifest.display).toBe('standalone')
    expect(new URL(manifest.start_url, manifestUrl).pathname).toBe(APP_BASE_PATH)
    expect(new URL(manifest.scope, manifestUrl).pathname).toBe(APP_BASE_PATH)
    expect(new URL(manifest.id, manifestUrl).pathname).toBe(APP_BASE_PATH)
    expect(manifest.icons.some((icon: { sizes: string; type: string }) => icon.sizes === '192x192' && icon.type === 'image/png')).toBe(true)
    expect(manifest.icons.some((icon: { sizes: string; type: string }) => icon.sizes === '512x512' && icon.type === 'image/png')).toBe(true)
    for (const icon of manifest.icons as Array<{ src: string }>) {
      const iconUrl = new URL(icon.src, manifestUrl)
      expect(iconUrl.pathname.startsWith(APP_BASE_PATH), `icon ${icon.src} inside base`).toBe(true)
      const iconResponse = await page.request.get(iconUrl.href)
      expect(iconResponse.status(), `manifest icon ${icon.src}`).toBe(200)
    }

    // Resource timing entries from the initial load are all under the base path.
    const resourcePaths = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .map((entry) => new URL(entry.name).pathname)
        .filter((pathname) => pathname !== '/favicon.ico'),
    )
    expect(resourcePaths.length).toBeGreaterThan(0)
    expect(resourcePaths.every((pathname) => pathname.startsWith(APP_BASE_PATH))).toBe(true)

    // Service worker is registered at /Frontend-Project-WorkNest/sw.js with project scope.
    await waitForServiceWorkerControl(page)
    const registration = await page.evaluate(async () => {
      const registrations = await navigator.serviceWorker.getRegistrations()
      const reg = registrations[0]
      return {
        count: registrations.length,
        scope: reg?.scope ?? null,
        scriptURL: reg?.active?.scriptURL ?? reg?.waiting?.scriptURL ?? reg?.installing?.scriptURL ?? null,
        controllerURL: navigator.serviceWorker.controller?.scriptURL ?? null,
      }
    })
    expect(registration.count).toBe(1)
    expect(new URL(registration.scope!, origin).pathname).toBe(APP_BASE_PATH)
    expect(new URL(registration.scriptURL!, origin).pathname).toBe(`${APP_BASE_PATH}sw.js`)
    expect(new URL(registration.controllerURL!, origin).pathname).toBe(`${APP_BASE_PATH}sw.js`)

    const swText = await (await page.request.get(appPath('/sw.js'))).text()
    const buildId = /const BUILD_ID = '([a-f0-9]{12})'/.exec(swText)?.[1]
    expect(buildId, 'stamped BUILD_ID').toBeTruthy()
    expect(swText).not.toContain('__WORKNEST_')
    expect(swText).toContain(`const BASE_PATH = '${APP_BASE_PATH}'`)
    const precache = JSON.parse(/const PRECACHE_ASSETS = (\[[^\n]*\])/.exec(swText)?.[1] ?? '[]') as string[]
    expect(precache.length).toBeGreaterThanOrEqual(2)
    expect(precache.every((asset) => asset.startsWith(`${APP_BASE_PATH}assets/`))).toBe(true)

    const cacheName = `worknest-shell-${buildId}`
    await page.waitForFunction(async (expected) => (await caches.keys()).includes(expected), cacheName, {
      timeout: 15_000,
    })
    const cachePaths = await page.evaluate(async (expected) => {
      const cache = await caches.open(expected)
      return (await cache.keys()).map((request) => new URL(request.url).pathname)
    }, cacheName)
    expect(cachePaths.length).toBeGreaterThan(0)
    expect(cachePaths.every((pathname) => pathname.startsWith(APP_BASE_PATH))).toBe(true)
    expect(cachePaths).toContain(`${APP_BASE_PATH}manifest.webmanifest`)
    expect(cachePaths).toContain(`${APP_BASE_PATH}favicon.svg`)
    expect(cachePaths).toContain(`${APP_BASE_PATH}icon-192.png`)
    expect(cachePaths.some((pathname) => pathname === `${APP_BASE_PATH}index.html`)).toBe(true)
    expect(cachePaths.some((pathname) => /^\/Frontend-Project-WorkNest\/assets\/index-.*\.css$/.test(pathname))).toBe(true)
    expect(cachePaths.some((pathname) => /^\/Frontend-Project-WorkNest\/assets\/index-.*\.js$/.test(pathname))).toBe(true)

    expect(consoleErrors, `console errors: ${consoleErrors.join(' | ')}`).toEqual([])
    expect(failedRequests, `failed requests: ${failedRequests.join(' | ')}`).toEqual([])
    expect(badResponses, `HTTP >= 400 responses: ${badResponses.join(' | ')}`).toEqual([])
  })

  test('404.html fallback, direct nested routes, refresh, back/forward and all major modules under the base path', async ({ browser, page }) => {
    test.setTimeout(240_000)

    // Part A: service workers blocked, forcing the GitHub Pages 404.html fallback path.
    const noSwContext = await browser.newContext({ serviceWorkers: 'block' })
    const noSwPage = await noSwContext.newPage()
    const noSwConsoleErrors: string[] = []
    const noSwPageErrors: string[] = []
    noSwPage.on('console', (message) => {
      if (message.type() === 'error') noSwConsoleErrors.push(message.text().slice(0, 300))
    })
    noSwPage.on('pageerror', (error) => noSwPageErrors.push(error.message.slice(0, 300)))

    const fallbackResponse = await noSwPage.request.get(appPath('/app/projects/p-web/board'))
    expect(fallbackResponse.status()).toBe(404)
    const fallbackHtml = await fallbackResponse.text()
    expect(fallbackHtml).toContain('worknest:gh-pages-redirect')
    expect(fallbackHtml).toContain(`var base = ${JSON.stringify(APP_BASE_PATH)}`)
    expect(fallbackHtml).toContain(`${APP_BASE_PATH}assets/`)

    // Signed-out direct nested route goes 404.html -> base -> clean URL restore -> welcome.
    await noSwPage.goto(appPath('/app/projects/p-web/board'))
    await expect(noSwPage.getByRole('heading', { name: /Pick a profile/ })).toBeVisible()
    expect(new URL(noSwPage.url()).pathname).toBe(APP_BASE_PATH)

    await noSwPage.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
    await noSwPage.waitForURL('**/app')
    const skipNoSw = noSwPage.getByRole('button', { name: 'Skip tour' })
    await skipNoSw.waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined)
    if (await skipNoSw.isVisible().catch(() => false)) await skipNoSw.click()
    await expect(noSwPage.locator('main h1')).toContainText('Alex')

    await noSwPage.goto(appPath('/app/projects/p-web/board'))
    await noSwPage.waitForFunction((expected) => window.location.pathname === expected, appPath('/app/projects/p-web/board'))
    await expect(noSwPage.getByRole('heading', { name: 'Website Redesign', level: 1 })).toBeVisible()
    await expect(noSwPage.getByRole('heading', { name: 'In Progress', exact: true })).toBeVisible()
    await noSwPage.reload()
    await noSwPage.waitForFunction((expected) => window.location.pathname === expected, appPath('/app/projects/p-web/board'))
    await expect(noSwPage.getByRole('heading', { name: 'In Progress', exact: true })).toBeVisible()
    await expect(noSwPage.getByRole('button', { name: /Open task: Send updated sitemap to stakeholders/ })).toBeVisible()

    await noSwPage.goto(appPath('/app/documents/doc-web-brief'))
    await noSwPage.waitForFunction((expected) => window.location.pathname === expected, appPath('/app/documents/doc-web-brief'))
    await expect(noSwPage.locator('.wn-prose[contenteditable="true"]')).toContainText('Why we are redesigning')
    await noSwPage.reload()
    await expect(noSwPage.locator('.wn-prose[contenteditable="true"]')).toContainText('Why we are redesigning')

    await noSwPage.goto(appPath('/app/whiteboards/wb-homepage'))
    await noSwPage.waitForFunction((expected) => window.location.pathname === expected, appPath('/app/whiteboards/wb-homepage'))
    await expect(noSwPage.getByTestId('whiteboard-canvas')).toBeVisible()
    await expect(noSwPage.getByText('12 elements', { exact: true })).toBeVisible()
    await noSwPage.reload()
    await expect(noSwPage.getByTestId('whiteboard-canvas')).toBeVisible()

    await noSwPage.goto(appPath('/app/mindmaps/mm-site'))
    await noSwPage.waitForFunction((expected) => window.location.pathname === expected, appPath('/app/mindmaps/mm-site'))
    await expect(noSwPage.getByLabel('Mind map title')).toHaveValue('Website Architecture')
    await expect(noSwPage.locator('[data-testid^="mindmap-node-"]').first()).toBeVisible({ timeout: 15_000 })
    await noSwPage.reload()
    await expect(noSwPage.locator('[data-testid^="mindmap-node-"]').first()).toBeVisible({ timeout: 15_000 })

    await noSwPage.goto(appPath('/app/settings?tab=data'))
    await noSwPage.waitForFunction(
      (expected) => `${window.location.pathname}${window.location.search}` === expected,
      appPath('/app/settings?tab=data'),
    )
    await expect(noSwPage.getByRole('heading', { name: 'Local storage' })).toBeVisible()
    await noSwPage.reload()
    await expect(noSwPage.getByRole('heading', { name: 'Local storage' })).toBeVisible()

    // The only console noise allowed here is Chromium's HTTP 404 message for the
    // documented GitHub Pages 404.html document fallback; no runtime errors allowed.
    const unexpectedNoSwConsoleErrors = noSwConsoleErrors.filter(
      (message) => !/Failed to load resource: the server responded with a status of 404/.test(message),
    )
    expect(unexpectedNoSwConsoleErrors, `console errors: ${unexpectedNoSwConsoleErrors.join(' | ')}`).toEqual([])
    expect(noSwPageErrors, `page errors: ${noSwPageErrors.join(' | ')}`).toEqual([])
    await noSwContext.close()

    // Part B: normal profile with the service worker active, all modules + UI navigation.
    const consoleErrors: string[] = []
    const failedRequests: string[] = []
    const badResponses: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 300))
    })
    page.on('pageerror', (error) => consoleErrors.push(`PAGEERROR ${error.message.slice(0, 300)}`))
    page.on('requestfailed', (request) => {
      if (!isIgnorableFailedRequest(request)) {
        failedRequests.push(`${request.method()} ${request.url()} ${request.failure()?.errorText ?? ''}`)
      }
    })
    page.on('response', (response) => {
      const url = response.url()
      if (response.status() >= 400 && !url.endsWith('/favicon.ico')) {
        const pathname = new URL(url).pathname
        const isDocumentFallback =
          response.status() === 404 &&
          response.request().resourceType() === 'document' &&
          pathname.startsWith(APP_BASE_PATH) &&
          pathname !== APP_BASE_PATH
        if (!isDocumentFallback) badResponses.push(`${response.status()} ${url}`)
      }
    })

    await page.goto(appPath('/'))
    await expect(page.getByRole('heading', { name: /Pick a profile/ })).toBeVisible()
    await waitForServiceWorkerControl(page)
    await page.reload({ waitUntil: 'load' })
    await expect(page.getByRole('heading', { name: /Pick a profile/ })).toBeVisible()
    await page.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
    await page.waitForURL('**/app')
    const skip = page.getByRole('button', { name: 'Skip tour' })
    await skip.waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined)
    if (await skip.isVisible().catch(() => false)) await skip.click()
    await expect(page.getByRole('heading', { name: 'Daily overview' })).toBeVisible()

    // Workspace navigation + switch.
    await page.getByRole('button', { name: /Switch workspace\. Current: Development Team/ }).click()
    await page.getByRole('menuitem', { name: /University Project/ }).click()
    await expect(page.getByRole('button', { name: /Switch workspace\. Current: University Project/ })).toBeVisible()
    await page.getByRole('button', { name: /Switch workspace\. Current: University Project/ }).click()
    await page.getByRole('menuitem', { name: /Development Team/ }).click()
    await expect(page.getByRole('button', { name: /Switch workspace\. Current: Development Team/ })).toBeVisible()

    // Back/forward with client-side navigation.
    await page.getByRole('link', { name: 'Projects', exact: true }).first().click()
    await expect(page.getByRole('heading', { name: 'Projects', level: 1 })).toBeVisible()
    expect(new URL(page.url()).pathname).toBe(appPath('/app/projects'))
    await page.getByRole('link', { name: 'Documents', exact: true }).first().click()
    await expect(page.getByRole('heading', { name: 'Documents', level: 1 })).toBeVisible()
    expect(new URL(page.url()).pathname).toBe(appPath('/app/documents'))
    await page.goBack()
    await expect(page.getByRole('heading', { name: 'Projects', level: 1 })).toBeVisible()
    expect(new URL(page.url()).pathname).toBe(appPath('/app/projects'))
    await page.goForward()
    await expect(page.getByRole('heading', { name: 'Documents', level: 1 })).toBeVisible()
    expect(new URL(page.url()).pathname).toBe(appPath('/app/documents'))

    // Kanban + task drawer + refresh under the base path.
    await page.goto(appPath('/app/projects/p-web/board'))
    await expect(page.getByRole('heading', { name: 'In Progress', exact: true })).toBeVisible()
    await page.getByRole('button', { name: /Open task: Send updated sitemap to stakeholders/ }).click()
    await expect(page.getByRole('dialog').getByLabel('Task title')).toHaveValue('Send updated sitemap to stakeholders')
    await page.getByRole('button', { name: 'Close task details' }).click()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'In Progress', exact: true })).toBeVisible()

    // Documents editor + refresh.
    await page.goto(appPath('/app/documents/doc-web-brief'))
    await expect(page.locator('.wn-prose[contenteditable="true"]')).toContainText('Why we are redesigning')
    await page.reload()
    await expect(page.locator('.wn-prose[contenteditable="true"]')).toContainText('Why we are redesigning')

    // Whiteboard + mind map + refresh.
    await page.goto(appPath('/app/whiteboards/wb-homepage'))
    await expect(page.getByTestId('whiteboard-canvas')).toBeVisible()
    await page.reload()
    await expect(page.getByTestId('whiteboard-canvas')).toBeVisible()
    await page.goto(appPath('/app/mindmaps/mm-site'))
    await expect(page.getByLabel('Mind map title')).toHaveValue('Website Architecture')
    await page.reload()
    await expect(page.locator('[data-testid^="mindmap-node-"]').first()).toBeVisible({ timeout: 15_000 })

    // Calendar, focus timer, habits.
    await page.goto(appPath('/app/calendar'))
    await expect(page.getByRole('heading', { name: 'Calendar', level: 1 })).toBeVisible()
    await page.goto(appPath('/app/focus'))
    await page.getByRole('button', { name: 'Start focus' }).click()
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
    await page.getByRole('button', { name: 'Pause' }).click()
    await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible()
    await page.getByRole('button', { name: 'Reset' }).click()
    await expect(page.getByRole('button', { name: 'Start focus' })).toBeVisible()
    await page.goto(appPath('/app/habits'))
    await expect(page.getByRole('heading', { name: 'Habits & goals', level: 1 })).toBeVisible()
    await expect(page.getByText('Deep work sessions').first()).toBeVisible()

    // Notifications drawer + settings persistence.
    await page.getByRole('button', { name: /Notifications/ }).click()
    await expect(page.getByRole('dialog').getByText('Notifications', { exact: true }).first()).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    await page.goto(appPath('/app/settings?tab=data'))
    await expect(page.getByRole('heading', { name: 'Local storage' })).toBeVisible()
    await expect(page.getByText('IndexedDB saved')).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Local storage' })).toBeVisible()

    // Mobile viewport navigation and no horizontal overflow.
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(appPath('/'))
    await expect(page.getByRole('heading', { name: /Pick a profile/ })).toBeVisible()
    await page.getByRole('button', { name: /Continue as Alex/ }).click()
    await page.waitForURL('**/app')
    await expect(page.locator('main h1')).toContainText('Alex')
    await page.getByRole('button', { name: 'Open navigation menu' }).click()
    const drawer = page.getByRole('dialog', { name: 'Navigation' })
    await expect(drawer).toBeVisible()
    await drawer.getByRole('link', { name: 'My Day' }).click()
    await page.waitForURL('**/app/my-day')
    await expect(page.getByRole('heading', { name: 'My Day', level: 1 })).toBeVisible()
    const overflow = await page.evaluate(() => ({ body: document.body.scrollWidth, viewport: document.documentElement.clientWidth }))
    expect(overflow.body).toBeLessThanOrEqual(overflow.viewport + 1)

    expect(consoleErrors, `console errors: ${consoleErrors.join(' | ')}`).toEqual([])
    expect(failedRequests, `failed requests: ${failedRequests.join(' | ')}`).toEqual([])
    expect(badResponses, `HTTP >= 400 responses: ${badResponses.join(' | ')}`).toEqual([])
  })

  test('IndexedDB persistence, BroadcastChannel cross-tab sync and offline nested-route reload', async ({ page, context }) => {
    test.setTimeout(150_000)
    const consoleErrors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 300))
    })
    page.on('pageerror', (error) => consoleErrors.push(`PAGEERROR ${error.message.slice(0, 300)}`))

    await enterAsAlex(page)
    await expect(page.getByRole('heading', { name: 'Daily overview' })).toBeVisible()
    await page.getByLabel('Add a task to My Day').fill('Phase 5 GitHub Pages persistence check')
    await page.getByRole('button', { name: 'Add to My Day', exact: true }).last().click()
    await expect(page.getByText('Phase 5 GitHub Pages persistence check').first()).toBeVisible()
    await page.waitForTimeout(900)

    // Second same-browser tab receives the change through BroadcastChannel.
    const secondTab = await context.newPage()
    await secondTab.goto(appPath('/app'))
    await expect(secondTab.locator('main h1')).toContainText('Alex')
    await expect(secondTab.getByText('Phase 5 GitHub Pages persistence check').first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByRole('button', { name: /1 connected tab/ })).toBeVisible({ timeout: 8000 })

    await secondTab.getByLabel('Add a task to My Day').fill('Phase 5 second tab sync check')
    await secondTab.getByRole('button', { name: 'Add to My Day', exact: true }).last().click()
    await expect(page.getByText('Phase 5 second tab sync check').first()).toBeVisible({ timeout: 10_000 })

    await secondTab.close()
    await expect(page.getByRole('button', { name: /1 connected tab/ })).toHaveCount(0, { timeout: 6000 })

    // Stored in IndexedDB and preserved after reload/settings view.
    await page.goto(appPath('/app/settings?tab=data'))
    await expect(page.getByRole('heading', { name: 'Local storage' })).toBeVisible()
    await expect(page.getByText('IndexedDB saved')).toBeVisible()
    await page.reload()
    await expect(page.getByText('IndexedDB saved')).toBeVisible()
    await page.goto(appPath('/app'))
    await expect(page.getByText('Phase 5 GitHub Pages persistence check').first()).toBeVisible()
    await expect(page.getByText('Phase 5 second tab sync check').first()).toBeVisible()

    // Establish SW control under the repository scope, then cache a visited nested route.
    await waitForServiceWorkerControl(page)
    await page.reload({ waitUntil: 'load' })
    await expect(page.locator('main h1')).toContainText('Alex')
    await page.goto(appPath('/app/projects/p-web/board'))
    await expect(page.getByRole('heading', { name: 'In Progress', exact: true })).toBeVisible()
    await page.waitForTimeout(500)

    await context.setOffline(true)
    try {
      await page.reload({ waitUntil: 'load' })
      await expect(page.getByRole('heading', { name: 'In Progress', exact: true })).toBeVisible({ timeout: 15_000 })
      expect(new URL(page.url()).pathname).toBe(appPath('/app/projects/p-web/board'))
    } finally {
      await context.setOffline(false)
    }

    expect(consoleErrors, `console errors: ${consoleErrors.join(' | ')}`).toEqual([])
  })
})

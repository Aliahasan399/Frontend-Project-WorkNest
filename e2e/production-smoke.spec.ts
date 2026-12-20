import { test, expect, type Page } from '@playwright/test'

const configuredBaseUrl = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4173'
const testBaseUrl = new URL(configuredBaseUrl)
const basePath = testBaseUrl.pathname.replace(/\/$/, '')
const appBaseUrl = basePath === '' ? '/' : `${basePath}/`
const isGitHubPages =
  /(^|\.)github\.io$/i.test(testBaseUrl.hostname) || process.env.WORKNEST_HOSTING === 'github-pages'

function appPath(path = '/'): string {
  return `${basePath}${path.startsWith('/') ? path : `/${path}`}` || '/'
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

test.describe('Production release smoke (local preview or PLAYWRIGHT_BASE_URL)', () => {
  test('fresh profile: metadata, deep links, refresh, all major routes, mobile nav and console/network health', async ({ page }) => {
    test.setTimeout(180_000)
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
        // GitHub Pages has no server-side SPA rewrites: a first direct nested-route
        // request is answered by 404.html (document, HTTP 404) which client-redirects
        // to the project base and restores the route. Asset/API 404s still fail here.
        const isDocumentFallback =
          isGitHubPages &&
          response.status() === 404 &&
          response.request().resourceType() === 'document' &&
          pathname.startsWith(appBaseUrl) &&
          pathname !== appBaseUrl
        if (!isDocumentFallback) badResponses.push(`${response.status()} ${url}`)
      }
    })

    // Welcome + static metadata/assets.
    await page.goto(appPath('/'))
    await expect(page.getByRole('heading', { name: /Pick a profile/ })).toBeVisible()
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      'href',
      new URL(appPath('/manifest.webmanifest'), testBaseUrl.origin).pathname,
    )
    const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content')
    // The canonical production OG image is absolute; relative builds must resolve inside the base path.
    if (/^https?:\/\//.test(ogImage ?? '')) {
      expect(ogImage).toBe('https://aliahasan399.github.io/Frontend-Project-WorkNest/og-cover.png')
    } else {
      expect(new URL(ogImage!, testBaseUrl.origin).pathname).toBe(
        new URL(appPath('/og-cover.png'), testBaseUrl.origin).pathname,
      )
    }
    for (const asset of [
      '/manifest.webmanifest',
      '/og-cover.png',
      '/favicon.svg',
      '/robots.txt',
      '/icon-192.png',
      '/icon-512.png',
      '/icon-maskable-512.png',
      '/apple-touch-icon.png',
    ]) {
      const response = await page.request.get(appPath(asset))
      expect(response.status(), `asset ${asset}`).toBe(200)
    }

    // Signed-out deep link must resolve to the SPA shell and redirect to welcome.
    await page.goto(appPath('/app/projects/p-web/board'))
    await page.waitForURL('**/')
    await expect(page.getByRole('heading', { name: /Pick a profile/ })).toBeVisible()

    await enterAsAlex(page)
    await expect(page.getByRole('heading', { name: 'Daily overview' })).toBeVisible()

    // Workspace switching.
    await page.getByRole('button', { name: /Switch workspace\. Current: Development Team/ }).click()
    await page.getByRole('menuitem', { name: /University Project/ }).click()
    await expect(page.getByRole('button', { name: /Switch workspace\. Current: University Project/ })).toBeVisible()
    await page.getByRole('button', { name: /Switch workspace\. Current: University Project/ }).click()
    await page.getByRole('menuitem', { name: /Development Team/ }).click()
    await expect(page.getByRole('button', { name: /Switch workspace\. Current: Development Team/ })).toBeVisible()

    // Projects + Kanban + task drawer + direct refresh.
    await page.goto(appPath('/app/projects'))
    await expect(page.getByRole('heading', { name: 'Projects', level: 1 })).toBeVisible()
    await page.goto(appPath('/app/projects/p-web/board'))
    await expect(page.getByRole('heading', { name: 'Website Redesign', level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'In Progress', exact: true })).toBeVisible()
    await page.getByRole('button', { name: /Open task: Send updated sitemap to stakeholders/ }).click()
    await expect(page.getByRole('dialog').getByLabel('Task title')).toHaveValue('Send updated sitemap to stakeholders')
    await page.getByRole('button', { name: 'Close task details' }).click()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'In Progress', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: /Open task: Send updated sitemap to stakeholders/ })).toBeVisible()

    // Documents + editor + direct refresh.
    await page.goto(appPath('/app/documents'))
    await expect(page.getByRole('heading', { name: 'Documents', level: 1 })).toBeVisible()
    await page.getByRole('link', { name: /Website Redesign Brief/ }).first().click()
    await page.waitForURL(/\/app\/documents\/doc-web-brief/)
    await expect(page.locator('.wn-prose[contenteditable="true"]')).toContainText('Why we are redesigning')
    await page.reload()
    await expect(page.locator('.wn-prose[contenteditable="true"]')).toContainText('Why we are redesigning')

    // Whiteboard + direct refresh.
    await page.goto(appPath('/app/whiteboards/wb-homepage'))
    await expect(page.getByTestId('whiteboard-canvas')).toBeVisible()
    await expect(page.getByText('12 elements', { exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByTestId('whiteboard-canvas')).toBeVisible()

    // Mind map + direct refresh.
    await page.goto(appPath('/app/mindmaps/mm-site'))
    await expect(page.getByLabel('Mind map title')).toHaveValue('Website Architecture')
    await expect(page.locator('[data-testid^="mindmap-node-"]').first()).toBeVisible({ timeout: 15_000 })
    await page.reload()
    await expect(page.locator('[data-testid^="mindmap-node-"]').first()).toBeVisible({ timeout: 15_000 })

    // Calendar.
    await page.goto(appPath('/app/calendar'))
    await expect(page.getByRole('heading', { name: 'Calendar', level: 1 })).toBeVisible()
    await expect(page.getByText('Send updated sitemap to stakeholders').first()).toBeVisible()

    // Focus timer: start, pause, reset (no session completed).
    await page.goto(appPath('/app/focus'))
    await expect(page.getByRole('heading', { name: 'Focus', level: 1 })).toBeVisible()
    await page.getByRole('button', { name: 'Start focus' }).click()
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
    await page.getByRole('button', { name: 'Pause' }).click()
    await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible()
    await page.getByRole('button', { name: 'Reset' }).click()
    await expect(page.getByRole('button', { name: 'Start focus' })).toBeVisible()

    // Habits.
    await page.goto(appPath('/app/habits'))
    await expect(page.getByRole('heading', { name: 'Habits & goals', level: 1 })).toBeVisible()
    await expect(page.getByText('Deep work sessions').first()).toBeVisible()

    // Notifications drawer.
    await page.getByRole('button', { name: /Notifications/ }).click()
    await expect(page.getByRole('dialog').getByText('Notifications', { exact: true }).first()).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()

    // Settings + persistence after refresh + workspace export download available.
    await page.goto(appPath('/app/settings?tab=data'))
    await expect(page.getByRole('heading', { name: 'Local storage' })).toBeVisible()
    await expect(page.getByText('IndexedDB saved')).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Local storage' })).toBeVisible()
    await expect(page.locator('main h1')).toContainText('Settings')

    // Mobile navigation drawer.
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(appPath('/app'))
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

  test('existing profile: stored session and domain edits survive a new page and reload', async ({ page, context }) => {
    await enterAsAlex(page)
    await page.goto(appPath('/app/projects/p-web/board'))
    await page.getByRole('button', { name: /Open task: Send updated sitemap to stakeholders/ }).click()
    const panel = page.getByRole('dialog')
    await expect(panel.getByLabel('Task title')).toHaveValue('Send updated sitemap to stakeholders')
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()

    // Make a persisted domain change through the real UI: add a custom task to My Day.
    await page.goto(appPath('/app'))
    await page.getByLabel('Add a task to My Day').fill('Phase 3 existing profile check')
    await page.getByRole('button', { name: 'Add to My Day', exact: true }).last().click()
    await expect(page.getByText('Phase 3 existing profile check').first()).toBeVisible()
    await page.waitForTimeout(900)

    // Same browser profile, new page: session cookie/localStorage + IndexedDB are reused.
    const returning = await context.newPage()
    await returning.goto(appPath('/'))
    await expect(returning.getByRole('button', { name: /Continue as Alex/ })).toBeVisible()
    await returning.goto(appPath('/app'))
    await expect(returning.locator('main h1')).toContainText('Alex')
    await expect(returning.getByText('Phase 3 existing profile check').first()).toBeVisible()
    await returning.reload()
    await expect(returning.getByText('Phase 3 existing profile check').first()).toBeVisible()
    await returning.close()
  })

  test('deployed shell: stamped service worker pre-cache works offline and hosting checks match', async ({ page, context }) => {
    await page.goto(appPath('/'))
    await expect(page.getByRole('heading', { name: /Pick a profile/ })).toBeVisible()
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
    })
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 15_000 })

    const swResponse = await page.request.get(appPath('/sw.js'))
    expect(swResponse.status()).toBe(200)
    const swText = await swResponse.text()
    const buildId = /const BUILD_ID = '([a-f0-9]{12})'/.exec(swText)?.[1]
    expect(buildId, 'stamped BUILD_ID in /sw.js').toBeTruthy()
    expect(swText).not.toContain('__WORKNEST_')
    expect(swText).toContain(`const BASE_PATH = '${appBaseUrl}'`)
    const cacheName = `worknest-shell-${buildId}`
    await page.waitForFunction(async (expected) => (await caches.keys()).includes(expected), cacheName, {
      timeout: 15_000,
    })
    const cachedPaths = await page.evaluate(async () => {
      const paths: string[] = []
      for (const key of await caches.keys()) {
        const cache = await caches.open(key)
        for (const request of await cache.keys()) paths.push(new URL(request.url).pathname)
      }
      return paths
    })
    expect(cachedPaths.length).toBeGreaterThan(0)
    expect(cachedPaths.every((path) => path.startsWith(appBaseUrl))).toBe(true)

    const registration = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration()
      return { scope: reg?.scope ?? null, scriptURL: navigator.serviceWorker.controller?.scriptURL ?? null }
    })
    expect(new URL(registration.scope ?? '', testBaseUrl.origin).pathname).toBe(appBaseUrl)
    expect(new URL(registration.scriptURL ?? '', testBaseUrl.origin).pathname).toBe(`${appBaseUrl}sw.js`)

    // One online reload under the claimed worker establishes a controlled navigation client.
    await page.reload({ waitUntil: 'load' })
    await expect(page.getByRole('heading', { name: /Pick a profile/ })).toBeVisible()

    // Pre-cached shell + entry assets must render the welcome page offline.
    await context.setOffline(true)
    try {
      await page.reload({ waitUntil: 'load' })
      await expect(page.getByRole('heading', { name: /Pick a profile/ })).toBeVisible({ timeout: 15_000 })
    } finally {
      await context.setOffline(false)
    }

    // Vercel header checks apply to a real Vercel/Netlify deployment only; GitHub Pages
    // does not support custom response headers and is covered by the base-path tests.
    if (process.env.PLAYWRIGHT_BASE_URL && !isGitHubPages) {
      const html = await (await page.request.get(appPath('/'))).text()
      const assetPath = assetRefsFromHtml(html)
      expect(assetPath, 'module script asset path').toBeTruthy()
      const assetHeaders = await (await page.request.get(new URL(assetPath!, testBaseUrl.origin).pathname)).headers()
      expect(assetHeaders['cache-control'] ?? '').toContain('max-age=31536000')
      expect(assetHeaders['cache-control'] ?? '').toContain('immutable')

      const swHeaders = await swResponse.headers()
      expect(swHeaders['cache-control'] ?? '').toMatch(/max-age=0|no-cache|must-revalidate/)
      expect(swHeaders['service-worker-allowed']).toBe('/')

      const htmlHeaders = await (await page.request.get(appPath('/'))).headers()
      expect(htmlHeaders['cache-control'] ?? '').toMatch(/max-age=0|no-cache|must-revalidate/)
      expect(htmlHeaders['x-content-type-options']).toBe('nosniff')
      expect(htmlHeaders['referrer-policy']).toBe('strict-origin-when-cross-origin')
      expect(htmlHeaders['x-frame-options']).toBe('DENY')
      expect(htmlHeaders['permissions-policy'] ?? '').toContain('camera=()')
    }
  })
})

function assetRefsFromHtml(html: string): string | null {
  return /<script[^>]+type="module"[^>]+src="([^"]+\.js)"/.exec(html)?.[1] ?? null
}

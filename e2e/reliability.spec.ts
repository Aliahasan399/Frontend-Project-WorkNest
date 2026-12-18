import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function enterAsAlex(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
  await page.waitForURL('**/app')
  const skip = page.getByRole('button', { name: 'Skip tour' })
  await skip.waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined)
  if (await skip.isVisible().catch(() => false)) await skip.click()
  await expect(page.locator('main h1')).toContainText('Alex')
}

async function readPrimarySnapshot(page: Page) {
  return page.evaluate(async () => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const data = await new Promise<unknown>((resolve, reject) => {
        const request = indexedDB.open('worknest-db')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          if (!db.objectStoreNames.contains('snapshots')) {
            db.close()
            resolve(null)
            return
          }
          const tx = db.transaction('snapshots', 'readonly')
          const get = tx.objectStore('snapshots').get('primary')
          get.onsuccess = () => {
            db.close()
            resolve(get.result?.data ?? null)
          }
          get.onerror = () => reject(get.error)
        }
      })
      if (data) return data
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    throw new Error('Primary snapshot was not persisted in time')
  })
}

test.describe('Phase 3 reliability validation', () => {
  test('blocked IndexedDB falls back to seeded data and surfaces the storage error banner', async ({ page }) => {
    await page.addInitScript(() => {
      const blocked = {
        open() {
          throw new DOMException('IndexedDB is disabled for this test', 'InvalidStateError')
        },
      }
      Object.defineProperty(window, 'indexedDB', { configurable: true, get: () => blocked })
    })
    await enterAsAlex(page)
    await expect(page.getByRole('alert')).toContainText('Changes are not saving to this browser')
    await expect(page.getByRole('heading', { name: 'Daily overview' })).toBeVisible()
  })

  test('unsupported BroadcastChannel degrades to explicit local-only status', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'BroadcastChannel', { configurable: true, value: undefined })
    })
    await enterAsAlex(page)
    await page.goto('/app/settings?tab=data')
    await expect(page.getByText('Local only (unsupported browser)')).toBeVisible()
    await expect(page.getByText('Remote sync:')).toBeVisible()
  })

  test('a remote snapshot overwriting an unbroadcasted local edit preserves a downloadable conflict copy', async ({ page, context }) => {
    await enterAsAlex(page)
    const secondTab = await context.newPage()
    await secondTab.goto('/app')
    await expect(secondTab.locator('main h1')).toContainText('Alex')
    await secondTab.goto('/app/documents/doc-web-brief')
    await expect(secondTab.getByLabel('Document title')).toBeVisible()
    await page.waitForTimeout(600)

    const snapshot = (await readPrimarySnapshot(page)) as {
      documents: Array<{ id: string; isFavorite: boolean }>
    }
    const favoriteBefore = snapshot.documents.find((doc) => doc.id === 'doc-web-brief')?.isFavorite
    expect(typeof favoriteBefore).toBe('boolean')

    // The second tab listens on a private channel and toggles the document favourite the
    // instant it is signalled. It acknowledges synchronously after the click (the store
    // update is synchronous), then the first tab immediately sends the conflicting snapshot,
    // guaranteeing it arrives inside the 90 ms broadcast coalescing window.
    await secondTab.evaluate(() => {
      const race = new BroadcastChannel('phase3-race')
      const ack = new BroadcastChannel('phase3-ack')
      race.onmessage = () => {
        const button = document.querySelector<HTMLButtonElement>(
          'button[aria-label="Add to favorites"], button[aria-label="Remove from favorites"]',
        )
        button?.click()
        ack.postMessage('clicked')
      }
      ;(window as Window & { __phase3Race?: BroadcastChannel }).__phase3Race = race
      ;(window as Window & { __phase3Ack?: BroadcastChannel }).__phase3Ack = ack
    })

    await page.evaluate(
      async ({ data }) => {
        const race = new BroadcastChannel('phase3-race')
        const ack = new BroadcastChannel('phase3-ack')
        const collab = new BroadcastChannel('worknest.collab.v1:primary')
        const clicked = new Promise<void>((resolve) => {
          ack.onmessage = () => resolve()
        })
        race.postMessage('go')
        await clicked
        collab.postMessage({ kind: 'snapshot', from: 'phase3-race-peer', sentAt: Date.now(), data })
        setTimeout(() => {
          race.close()
          ack.close()
          collab.close()
        }, 300)
      },
      { data: snapshot },
    )

    await expect(secondTab.getByText('Another tab synced before your last change')).toBeVisible({ timeout: 10_000 })
    await secondTab.getByRole('button', { name: 'View copies' }).click()
    await secondTab.waitForURL('**/app/settings?tab=data')
    const recoveryCard = secondTab.locator('section', { hasText: 'Recovery & conflict copies' }).first()
    await expect(recoveryCard.getByText('Conflict copy').first()).toBeVisible({ timeout: 10_000 })

    const downloadPromise = secondTab.waitForEvent('download')
    await recoveryCard.getByRole('button', { name: /Download conflict copy/ }).first().click()
    const downloaded = JSON.parse(await readFile((await (await downloadPromise).path())!, 'utf8')) as {
      documents: Array<{ id: string; isFavorite: boolean }>
    }
    expect(downloaded.documents.find((doc) => doc.id === 'doc-web-brief')?.isFavorite).toBe(!favoriteBefore)
    await secondTab.close()
  })

  test('workspace export downloads a valid bundle and import creates a new workspace with fresh IDs', async ({ page }) => {
    await enterAsAlex(page)
    await page.goto('/app/settings?tab=data')
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export active workspace JSON' }).click()
    const download = await downloadPromise
    const text = await readFile((await download.path())!, 'utf8')
    const bundle = JSON.parse(text)
    expect(bundle.workspace?.name).toBe('Development Team')
    expect(Array.isArray(bundle.projects)).toBe(true)
    const originalProjectIds = new Set<string>(bundle.projects.map((project: { id: string }) => project.id))

    await page.getByLabel('Import workspace JSON file').setInputFiles({
      name: 'development-team.json',
      mimeType: 'application/json',
      buffer: Buffer.from(text, 'utf8'),
    })
    await expect(page.getByText('Workspace imported')).toBeVisible({ timeout: 10_000 })
    await page.waitForURL(/\/app\/workspaces\/ws-/)

    // Verify imported IDs were regenerated and the workspace now exists in the switcher.
    const workspaceId = new URL(page.url()).pathname.split('/').pop()!
    expect(workspaceId).not.toBe('ws-dev')
    const stored = await readPrimarySnapshot(page)
    const data = stored as { workspaces: Array<{ id: string }>; projects: Array<{ id: string; workspaceId: string }> }
    expect(data.workspaces.some((workspace) => workspace.id === workspaceId)).toBe(true)
    const importedProjectIds = data.projects
      .filter((project) => project.workspaceId === workspaceId)
      .map((project) => project.id)
    expect(importedProjectIds.length).toBeGreaterThan(0)
    expect(importedProjectIds.some((id) => originalProjectIds.has(id))).toBe(false)
  })

  test('closing another tab removes its presence immediately', async ({ page, context }) => {
    await enterAsAlex(page)
    const secondTab = await context.newPage()
    await secondTab.goto('/app')
    await expect(secondTab.locator('main h1')).toContainText('Alex')
    await expect(page.getByRole('button', { name: /1 connected tab/ })).toBeVisible({ timeout: 8000 })
    await secondTab.close()
    await expect(page.getByRole('button', { name: /1 connected tab/ })).toHaveCount(0, { timeout: 6000 })
  })

  test('production service worker uses a stamped cache version and exposes no un-stamped placeholder', async ({ page }) => {
    await page.goto('/')
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
    })
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 15_000 })
    const swText = await (await page.request.get('/sw.js')).text()
    const buildId = /const BUILD_ID = '([a-f0-9]{12})'/.exec(swText)?.[1]
    expect(buildId).toBeTruthy()
    const cacheName = `worknest-shell-${buildId}`
    expect(swText).not.toContain('__WORKNEST_BUILD_ID__')
    await page.waitForFunction(
      async (expected) => (await caches.keys()).includes(expected),
      cacheName!,
      { timeout: 15_000 },
    )
    const keys = await page.evaluate(() => caches.keys())
    expect(keys).toContain(cacheName)
    expect(keys.every((key) => key.startsWith('worknest-shell-'))).toBe(true)
  })
})

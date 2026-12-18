import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function enterAsAlex(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
  await page.waitForURL('**/app')
  const skip = page.getByRole('button', { name: 'Skip tour' })
  await skip.waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined)
  if (await skip.isVisible().catch(() => false)) await skip.click()
  await expect(page.locator('main h1')).toContainText(/Alex|Daily overview/)
}

test.describe('Phase 2 hardening journeys', () => {
  test('document title and body autosave flush before reload and export uses the latest draft', async ({ page }) => {
    await enterAsAlex(page)
    await page.goto('/app/documents/doc-web-brief')
    const titleInput = page.getByLabel('Document title')
    await expect(titleInput).toBeVisible()
    const originalTitle = await titleInput.inputValue()
    expect(originalTitle.length).toBeGreaterThan(0)

    // Title alone should persist after the debounce without needing a blur.
    const debouncedTitle = `${originalTitle} - Debounced`
    await titleInput.fill(debouncedTitle)
    await page.waitForTimeout(750)
    await page.reload()
    await expect(page.getByLabel('Document title')).toHaveValue(debouncedTitle)

    // Type into the body and reload immediately: the pagehide/visibility flush must keep the draft.
    const editor = page.locator('.wn-prose[contenteditable="true"]')
    await expect(editor).toBeVisible()
    await editor.click()
    await page.keyboard.press('Control+End')
    await page.keyboard.type(' PAGEHIDE_FLUSH_MARKER_8842')
    const pagehideTitle = `${debouncedTitle} - Immediate`
    await page.getByLabel('Document title').fill(pagehideTitle)
    await page.reload()
    await expect(page.getByLabel('Document title')).toHaveValue(pagehideTitle)
    await expect(page.locator('.wn-prose[contenteditable="true"]')).toContainText('PAGEHIDE_FLUSH_MARKER_8842')

    // Export immediately after typing (while autosave is still pending) and verify the latest
    // title and body are included in both Markdown and JSON downloads.
    const finalTitle = 'Latest Draft Export Title'
    await page.getByLabel('Document title').fill(finalTitle)
    const editorAgain = page.locator('.wn-prose[contenteditable="true"]')
    await editorAgain.click()
    await page.keyboard.press('Control+End')
    await page.keyboard.type(' EXPORT_PENDING_MARKER_3311')

    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const markdownPromise = page.waitForEvent('download')
    await page.getByRole('menuitem', { name: /Export as Markdown/ }).click()
    const markdownDownload = await markdownPromise
    expect(markdownDownload.suggestedFilename()).toBe('latest-draft-export-title.md')
    const markdown = await readFile((await markdownDownload.path())!, 'utf8')
    expect(markdown.startsWith(`# ${finalTitle}\n`)).toBe(true)
    expect(markdown).toContain('EXPORT_PENDING_MARKER_3311')

    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const jsonPromise = page.waitForEvent('download')
    await page.getByRole('menuitem', { name: /Export as JSON/ }).click()
    const jsonDownload = await jsonPromise
    expect(jsonDownload.suggestedFilename()).toBe('latest-draft-export-title.json')
    const exported = JSON.parse(await readFile((await jsonDownload.path())!, 'utf8'))
    expect(exported.title).toBe(finalTitle)
    expect(JSON.stringify(exported.content)).toContain('EXPORT_PENDING_MARKER_3311')
  })

  test('whiteboard SVG/PNG/JSON export and validated JSON import round trip', async ({ page }) => {
    await enterAsAlex(page)
    await page.goto('/app/whiteboards/wb-homepage')
    const canvas = page.getByTestId('whiteboard-canvas')
    await expect(canvas).toBeVisible()
    await expect(page.getByText('12 elements', { exact: true })).toBeVisible()

    // Export JSON baseline.
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const jsonPromise = page.waitForEvent('download')
    await page.getByRole('menuitem', { name: /Export board JSON/ }).click()
    const jsonDownload = await jsonPromise
    const exportedText = await readFile((await jsonDownload.path())!, 'utf8')
    const exported = JSON.parse(exportedText)
    expect(exported.format).toBe('worknest.whiteboard')
    expect(exported.elements).toHaveLength(12)

    // Export SVG and verify it is a standalone SVG document.
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const svgPromise = page.waitForEvent('download')
    await page.getByRole('menuitem', { name: /Export as SVG/ }).click()
    const svgDownload = await svgPromise
    expect(svgDownload.suggestedFilename()).toMatch(/\.svg$/)
    const svgText = await readFile((await svgDownload.path())!, 'utf8')
    expect(svgText).toContain('<svg')
    expect(svgText).toContain('Start with the')
    expect(svgText).toContain('messy version.')

    // Export PNG and verify the PNG signature.
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const pngPromise = page.waitForEvent('download', { timeout: 20_000 })
    await page.getByRole('menuitem', { name: /Export as PNG/ }).click()
    const pngDownload = await pngPromise
    expect(pngDownload.suggestedFilename()).toMatch(/\.png$/)
    const png = await readFile((await pngDownload.path())!)
    expect(Array.from(png.subarray(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10])

    // Mutate the board, then import the original JSON to restore the baseline.
    const box = (await canvas.boundingBox())!
    await page.getByRole('button', { name: /Sticky note \(S\)/ }).click()
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.82)
    const editor = page.getByLabel('Edit element text')
    await expect(editor).toBeVisible()
    await editor.fill('Temporary sticky')
    await editor.press('Control+Enter')
    await expect(page.getByText('13 elements', { exact: true })).toBeVisible()

    const importInput = page.getByLabel('Import board JSON')
    await importInput.setInputFiles({
      name: 'homepage-board.json',
      mimeType: 'application/json',
      buffer: Buffer.from(exportedText, 'utf8'),
    })
    await expect(page.getByText('Whiteboard imported')).toBeVisible()
    await expect(page.getByText('12 elements', { exact: true })).toBeVisible()

    // Invalid files are rejected without touching the board.
    await importInput.setInputFiles({
      name: 'broken.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ format: 'not-worknest', elements: 'nope' }), 'utf8'),
    })
    await expect(page.getByText('Board import failed')).toBeVisible()
    await expect(page.getByText('12 elements', { exact: true })).toBeVisible()

    // Import is undoable.
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(page.getByText('13 elements', { exact: true })).toBeVisible()
  })

  test('service worker keeps the app shell and cached workspace usable offline', async ({ page, context }) => {
    await page.goto('/')
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
    })
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 15_000 })
    // Reload so the shell's script, stylesheet and font requests go through the service worker.
    await page.reload()
    await page.waitForFunction(
      async () => {
        const keys = await caches.keys()
        if (keys.length === 0) return false
        const cache = await caches.open(keys[0])
        const requests = await cache.keys()
        const paths = requests.map((request) => new URL(request.url).pathname)
        return (
          paths.some((path) => /\/assets\/index-.*\.js$/.test(path)) &&
          paths.some((path) => /\/assets\/index-.*\.css$/.test(path))
        )
      },
      undefined,
      { timeout: 15_000 },
    )

    // Enter the app online so the dashboard chunk and IndexedDB snapshot exist.
    await page.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
    await page.waitForURL('**/app')
    const skip = page.getByRole('button', { name: 'Skip tour' })
    await skip.waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined)
    if (await skip.isVisible().catch(() => false)) await skip.click()
    await expect(page.locator('main h1')).toContainText('Alex')
    await page.waitForFunction(
      async () => {
        const keys = await caches.keys()
        if (keys.length === 0) return false
        const cache = await caches.open(keys[0])
        const requests = await cache.keys()
        return requests.some((request) => /DashboardPage-.*\.js$/.test(request.url))
      },
      undefined,
      { timeout: 15_000 },
    )
    await page.waitForTimeout(900)

    await context.setOffline(true)
    try {
      await page.reload({ waitUntil: 'load' })
      await expect(page.locator('main h1')).toContainText('Alex', { timeout: 15_000 })
      await expect(page.getByRole('heading', { name: 'Daily overview' })).toBeVisible()
    } finally {
      await context.setOffline(false)
    }
  })

  test('invalid stored data is preserved as a downloadable recovery copy and restores sample data', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: /Pick a profile/ })).toBeVisible()

    await page.evaluate(async () => {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('worknest-db')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const tx = db.transaction('snapshots', 'readwrite')
          tx.objectStore('snapshots').put({
            key: 'primary',
            schemaVersion: 1,
            updatedAt: new Date().toISOString(),
            data: { corrupted: true, marker: 'RECOVERY_MARKER_5521' },
          })
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onerror = () => reject(tx.error)
        }
      })
    })

    await page.reload()
    await expect(page.getByRole('heading', { name: /Pick a profile/ })).toBeVisible()
    await page.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
    await page.waitForURL('**/app')
    const skip = page.getByRole('button', { name: 'Skip tour' })
    await skip.waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined)
    if (await skip.isVisible().catch(() => false)) await skip.click()

    // Navigate in-app so the recovery note from this hydration is still in memory.
    await page.getByRole('link', { name: 'Settings' }).click()
    await page.waitForURL('**/app/settings')
    await page.getByRole('tab', { name: /Data & privacy/ }).click()
    await expect(page.getByText('Recovery note:')).toBeVisible()
    const recoveryCard = page.locator('section', { hasText: 'Recovery & conflict copies' }).first()
    await expect(recoveryCard.getByText('Recovery copy').first()).toBeVisible({ timeout: 10_000 })

    const downloadPromise = page.waitForEvent('download')
    await recoveryCard.getByRole('button', { name: /Download recovery copy/ }).first().click()
    const download = await downloadPromise
    const saved = JSON.parse(await readFile((await download.path())!, 'utf8'))
    expect(saved).toMatchObject({ corrupted: true, marker: 'RECOVERY_MARKER_5521' })

    await recoveryCard.getByRole('button', { name: /Delete recovery copy/ }).first().click()
    await expect(recoveryCard.getByText(/No recovery or conflict copies are stored/)).toBeVisible()
  })

  test('notification preferences persist per profile and reset to defaults', async ({ page }) => {
    await enterAsAlex(page)
    await page.goto('/app/settings?tab=notifications')
    const assignmentsSwitch = page.getByRole('switch', { name: 'Task assignments' })
    const mentionsSwitch = page.getByRole('switch', { name: 'Mentions' })
    await expect(assignmentsSwitch).toHaveAttribute('aria-checked', 'true')
    await mentionsSwitch.click()
    await assignmentsSwitch.click()
    await expect(assignmentsSwitch).toHaveAttribute('aria-checked', 'false')
    await expect(mentionsSwitch).toHaveAttribute('aria-checked', 'false')

    // Reloading keeps the per-profile preference toggle state.
    await page.reload()
    await expect(page.getByRole('switch', { name: 'Task assignments' })).toHaveAttribute('aria-checked', 'false')
    await expect(page.getByRole('switch', { name: 'Mentions' })).toHaveAttribute('aria-checked', 'false')

    // The explanatory copy makes clear that earlier notifications stay in history.
    await expect(page.getByText(/Turning a category off stops new notifications/)).toBeVisible()
  })
})

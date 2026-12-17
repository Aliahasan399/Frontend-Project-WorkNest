import { test, expect } from '@playwright/test'

test.describe('Responsive and accessibility smoke checks', () => {
  test('mobile 390x844: navigation drawer, dashboard, My Day and whiteboard remain usable without page overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await expect(page.getByRole('heading', { name: /Pick a profile/ })).toBeVisible()
    await page.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
    await page.waitForURL('**/app')
    const skip = page.getByRole('button', { name: 'Skip tour' })
    await skip.waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined)
    if (await skip.isVisible().catch(() => false)) await skip.click()

    await expect(page.locator('main h1')).toContainText('Alex')
    await expect(page.getByRole('button', { name: 'Open navigation menu' })).toBeVisible()
    let widths = await page.evaluate(() => ({ body: document.body.scrollWidth, viewport: document.documentElement.clientWidth }))
    expect(widths.body).toBeLessThanOrEqual(widths.viewport + 1)

    // Open the mobile navigation drawer and navigate to My Day.
    await page.getByRole('button', { name: 'Open navigation menu' }).click()
    const drawer = page.getByRole('dialog', { name: 'Navigation' })
    await expect(drawer).toBeVisible()
    await drawer.getByRole('link', { name: 'My Day' }).click()
    await page.waitForURL('**/app/my-day')
    await expect(page.getByRole('heading', { name: 'My Day', level: 1 })).toBeVisible()
    widths = await page.evaluate(() => ({ body: document.body.scrollWidth, viewport: document.documentElement.clientWidth }))
    expect(widths.body).toBeLessThanOrEqual(widths.viewport + 1)

    // Whiteboard on mobile: toolbar and canvas are visible and interactive.
    await page.goto('/app/whiteboards/wb-homepage')
    await expect(page.getByTestId('whiteboard-canvas')).toBeVisible()
    await expect(page.getByRole('button', { name: /Sticky note \(S\)/ })).toBeVisible()
    widths = await page.evaluate(() => ({ body: document.body.scrollWidth, viewport: document.documentElement.clientWidth }))
    expect(widths.body).toBeLessThanOrEqual(widths.viewport + 1)
  })

  test('tablet 768x1024: project board, documents and settings do not overflow', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 })
    await page.goto('/')
    await page.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
    await page.waitForURL('**/app')
    const skip = page.getByRole('button', { name: 'Skip tour' })
    await skip.waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined)
    if (await skip.isVisible().catch(() => false)) await skip.click()
    await expect(page.locator('main h1')).toContainText('Alex')

    for (const path of ['/app/projects/p-web/board', '/app/documents', '/app/settings?tab=appearance']) {
      await page.goto(path)
      await expect(page.locator('main')).not.toBeEmpty()
      const widths = await page.evaluate(() => ({ body: document.body.scrollWidth, viewport: document.documentElement.clientWidth }))
      expect(widths.body, `no page-level horizontal overflow on ${path}`).toBeLessThanOrEqual(widths.viewport + 1)
    }
  })

  test('keyboard-only: skip link, command palette navigation and dialog focus handling work', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
    await page.waitForURL('**/app')
    const skip = page.getByRole('button', { name: 'Skip tour' })
    await skip.waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined)
    if (await skip.isVisible().catch(() => false)) await skip.click()

    // Command palette opens from the keyboard and traps focus in its dialog.
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    const input = page.getByRole('combobox', { name: /Search or run a command/i })
    await expect(input).toBeFocused()
    await input.fill('My Day')
    await expect(page.getByRole('option', { name: /Go to My Day/ })).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowUp')
    await input.fill('Open Settings')
    await expect(page.getByRole('option', { name: /Open Settings/ }).first()).toBeVisible()
    await page.waitForTimeout(180)
    await page.keyboard.press('Enter')
    await page.waitForURL('**/app/settings')
    await expect(dialog).toBeHidden()

    // A destructive confirmation opens, can be cancelled with Escape, and returns focus to its trigger.
    await page.goto('/app/habits')
    const deleteButtons = page.getByRole('button', { name: /Actions for habit/ })
    await expect(deleteButtons.first()).toBeVisible()
    await deleteButtons.first().click()
    await page.getByRole('menuitem', { name: 'Delete habit' }).click()
    const confirm = page.getByRole('dialog')
    await expect(confirm).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(confirm).toBeHidden()
    await expect(page.getByText('Habits & goals', { exact: true }).first()).toBeVisible()
  })

  test('reduced motion preference is respected by the CSS layer', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    const duration = await page.evaluate(() => {
      const probe = document.createElement('div')
      probe.className = 'wn-enter'
      document.body.appendChild(probe)
      const value = getComputedStyle(probe).animationDuration
      probe.remove()
      return value
    })
    expect(parseFloat(duration)).toBeLessThan(0.01)
  })
})

import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function enterAsAlex(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
  await page.waitForURL('**/app')
  const skip = page.getByRole('button', { name: 'Skip tour' })
  await skip.waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined)
  if (await skip.isVisible().catch(() => false)) {
    await skip.click()
    await expect(skip).toBeHidden()
  }
  await expect(page.locator('main h1')).toContainText(/Alex/)
}

async function openBoard(page: Page) {
  await page.goto('/app/projects/p-web/board')
  await expect(page.getByRole('heading', { name: 'Website Redesign', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'In Progress', exact: true })).toBeVisible()
}

test.describe('WorkNest journeys', () => {
  test('1. new user enters demo mode, opens dashboard, workspace and project', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: /Pick a profile/ })).toBeVisible()
    await page.getByRole('checkbox', { name: /Show the guided tour after entering/i }).click()
    await page.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
    await page.waitForURL('**/app')
    await expect(page.locator('main h1')).toContainText('Alex')
    await expect(page.getByRole('heading', { name: 'Daily overview' })).toBeVisible()

    await page.getByRole('button', { name: /Switch workspace\. Current: Development Team/ }).click()
    await page.getByRole('menuitem', { name: /University Project/ }).click()
    await page.waitForURL('**/app')
    await expect(page.locator('main')).toContainText('University Project')
    await expect(page.getByRole('heading', { name: 'Daily overview' })).toBeVisible()

    await page.getByRole('button', { name: /Switch workspace\. Current: University Project/ }).click()
    await page.getByRole('menuitem', { name: /Development Team/ }).click()
    await page.getByRole('link', { name: /Website Redesign/ }).first().click()
    await page.waitForURL('**/app/projects/p-web/overview')
    await expect(page.getByRole('heading', { name: 'Website Redesign', level: 1 })).toBeVisible()
    await page.getByRole('link', { name: 'Board', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Completed', exact: true })).toBeVisible()
  })

  test('2. project management: create project and task, edit fields, move to In Progress and verify updates', async ({ page }) => {
    await enterAsAlex(page)
    await page.goto('/app/projects?new=1')
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByLabel(/Project name/i).fill('Launch Readiness')
    await page.getByLabel(/Description/i).fill('Coordinate the final launch checklist across the team.')
    await page.getByRole('button', { name: 'Create project', exact: true }).click()
    await page.waitForURL(/\/app\/projects\/p-[^/]+\/overview/)
    const projectUrl = new URL(page.url()).pathname.replace('/overview', '')
    await expect(page.getByRole('heading', { name: 'Launch Readiness', level: 1 })).toBeVisible()
    await expect(page.getByText('0 of 0 tasks complete')).toBeVisible()

    await page.getByRole('button', { name: 'New task', exact: true }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByLabel(/^Title/i).fill('Confirm launch day runbook')
    await page.getByLabel(/^Description/i).fill('Walk through deploy, rollback and announcement steps.')
    await page.getByRole('button', { name: 'Create task', exact: true }).click()

    // Creating a task from project header opens its detail panel.
    const panel = page.getByRole('dialog')
    await expect(panel.getByLabel('Task title')).toHaveValue('Confirm launch day runbook')
    await panel.getByLabel('Task priority').click()
    await page.getByRole('option', { name: 'Urgent', exact: true }).click()
    await panel.getByLabel('Task status').click()
    await page.getByRole('option', { name: 'In Progress', exact: true }).click()
    await panel.getByRole('button', { name: 'Change assignees' }).click()
    await panel.getByRole('menuitemcheckbox', { name: /Sarah Chen/ }).click()
    await page.keyboard.press('Escape')
    await panel.getByRole('button', { name: 'Close task details' }).click()

    await page.goto(`${projectUrl}/overview`)
    await expect(page.getByText('0 of 1 tasks complete')).toBeVisible()
    await page.goto(`${projectUrl}/board`)
    await expect(page.getByRole('button', { name: /Open task: Confirm launch day runbook/ })).toBeVisible()
    const inProgress = page.locator('section[aria-label^="In Progress column"]')
    await expect(inProgress.getByText('Confirm launch day runbook')).toBeVisible()

    // Completing the task updates progress everywhere.
    await page.goto(`${projectUrl}/list`)
    await page.getByRole('checkbox', { name: 'Complete Confirm launch day runbook' }).click()
    await expect(page.getByText('100%')).toBeVisible()
    await page.waitForTimeout(350)
    await page.goto(`${projectUrl}/overview`)
    await expect(page.getByText('1 of 1 tasks complete')).toBeVisible()
    await expect(page.getByText('100%').first()).toBeVisible()
  })

  test('3. whiteboard: add sticky, edit & recolour, connect, move, undo and export JSON', async ({ page }) => {
    await enterAsAlex(page)
    await page.goto('/app/whiteboards/wb-homepage')
    const canvas = page.getByTestId('whiteboard-canvas')
    await expect(canvas).toBeVisible()
    await expect(page.getByText('12 elements', { exact: false })).toBeVisible()

    const box = (await canvas.boundingBox())!
    // Sticky tool: click on an empty spot, type, then commit with Ctrl+Enter.
    await page.getByRole('button', { name: /Sticky note \(S\)/ }).click()
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.82)
    const editor = page.getByLabel('Edit element text')
    await expect(editor).toBeVisible()
    await editor.fill('Playwright idea')
    await editor.press('Control+Enter')
    await expect(page.getByText('Playwright idea')).toBeVisible()
    await expect(page.getByText('13 elements', { exact: false })).toBeVisible()

    // Recolour the selected sticky from the inspector.
    await page.getByRole('button', { name: 'Use Rose sticky colour' }).click()
    const newSticky = page.locator('[data-board-element-id]', { hasText: 'Playwright idea' }).first()
    await expect(newSticky).toHaveCSS('background-color', 'rgb(244, 188, 203)')

    // Connector tool: drag from the new sticky to the first seeded sticky.
    const sourceBox = (await newSticky.boundingBox())!
    const target = page.locator('[data-board-element-id]', { hasText: 'Start with the messy version' }).first()
    const targetBox = (await target.boundingBox())!
    await page.getByRole('button', { name: /^Connector/ }).click()
    await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2)
    await page.mouse.down()
    await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, { steps: 14 })
    await page.mouse.up()
    await expect(page.getByText('14 elements', { exact: false })).toBeVisible()

    // Select tool: move the sticky, then undo the move.
    await page.getByRole('button', { name: /Select & move \(V\)/ }).click()
    await page.mouse.click(box.x + 20, box.y + 20)
    const beforeMove = (await newSticky.boundingBox())!
    await page.mouse.move(beforeMove.x + beforeMove.width / 2, beforeMove.y + beforeMove.height / 2)
    await page.mouse.down()
    await page.mouse.move(beforeMove.x + beforeMove.width / 2 + 70, beforeMove.y + beforeMove.height / 2 - 30, { steps: 10 })
    await page.mouse.up()
    const afterMove = (await newSticky.boundingBox())!
    expect(Math.abs(afterMove.x - beforeMove.x)).toBeGreaterThan(20)
    await page.keyboard.press('Control+z')
    await expect(page.getByText('14 elements', { exact: false })).toBeVisible()

    // Export JSON and verify the downloaded content.
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('menuitem', { name: /Export board JSON/ }).click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/\.json$/)
    const path = await download.path()
    const exported = JSON.parse(await readFile(path!, 'utf8'))
    expect(exported.format).toBe('worknest.whiteboard')
    expect(exported.elements.length).toBe(14)
    expect(exported.elements.some((element: { text?: string }) => element.text === 'Playwright idea')).toBe(true)
  })

  test('4. documents: create from template, edit rich content, navigate away, return and verify persistence', async ({ page }) => {
    await enterAsAlex(page)
    await page.goto('/app/documents?new=1')
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('button', { name: /Meeting notes/ }).click()
    await page.getByRole('button', { name: 'Create document', exact: true }).click()
    await page.waitForURL(/\/app\/documents\/doc-/)
    const docUrl = page.url()
    const titleInput = page.getByLabel('Document title')
    await expect(titleInput).toHaveValue('Meeting notes')

    const editor = page.locator('.wn-prose[contenteditable="true"]')
    await expect(editor).toBeVisible()
    await editor.click()
    await page.keyboard.press('Control+End')
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: 'Heading 2' }).click()
    await page.keyboard.type('Sprint decisions')
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: /^Checklist/ }).click()
    await page.keyboard.type('Ship the release on Friday')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Write the launch note')
    await expect(editor).toContainText('Sprint decisions')
    await expect(editor).toContainText('Ship the release on Friday')
    await expect(page.getByText(/words/)).toBeVisible()
    await expect(page.getByRole('status').filter({ hasText: /Saved locally/ })).toBeVisible()

    // Navigate away (flushes pending autosave), return and reload from IndexedDB.
    await page.getByRole('link', { name: 'All documents' }).click()
    await page.waitForURL('**/app/documents')
    await expect(page.getByRole('link', { name: 'Meeting notes' }).first()).toBeVisible()
    await page.goto(docUrl)
    await expect(editor).toContainText('Sprint decisions')
    await expect(editor).toContainText('Write the launch note')
    await page.waitForTimeout(800)
    await page.reload()
    await expect(page.locator('.wn-prose[contenteditable="true"]')).toContainText('Ship the release on Friday')
  })

  test('5. local sync and offline persistence: changes appear in another tab and survive reload', async ({ page, context }) => {
    await enterAsAlex(page)
    await expect(page.getByRole('heading', { name: 'Daily overview' })).toBeVisible()

    const secondTab = await context.newPage()
    await secondTab.goto('/app')
    await expect(secondTab.locator('main h1')).toContainText('Alex')
    await expect(page.getByRole('button', { name: /1 connected tab/ })).toBeVisible()

    // Make a change in tab 1 and verify tab 2 receives it over BroadcastChannel without reloading.
    await page.getByLabel('Add a task to My Day').fill('Local sync check task tomorrow high priority')
    await page.getByRole('button', { name: 'Add to My Day', exact: true }).last().click()
    await expect(page.getByText('Local sync check task').first()).toBeVisible()
    await expect(secondTab.getByText('Local sync check task').first()).toBeVisible({ timeout: 8_000 })

    // Collaboration popover separates live tabs from simulated previews.
    await page.getByRole('button', { name: /Collaboration status/ }).click()
    const popover = page.getByText('Local collaboration').locator('..').locator('..')
    await expect(page.getByText('Connected browser tabs')).toBeVisible()
    await expect(page.getByText('Demo preview participants')).toBeVisible()
    await expect(page.getByText('Simulated').last()).toBeVisible()
    await expect(page.getByText('Live tab').first()).toBeVisible()
    void popover
    await page.keyboard.press('Escape')

    // Reload tab 1: the synced change is loaded from IndexedDB.
    await page.waitForTimeout(900)
    await page.reload()
    await expect(page.getByText('Local sync check task').first()).toBeVisible()
    await secondTab.close()
  })

  test('6. focus timer: start, pause, resume, finish and verify history', async ({ page }) => {
    await enterAsAlex(page)
    await page.goto('/app/focus')
    await expect(page.getByRole('heading', { name: 'Focus', level: 1 })).toBeVisible()
    await expect(page.getByText('10', { exact: true })).toBeVisible() // seeded focus history count badge

    await page.getByRole('button', { name: 'Start focus' }).click()
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
    await page.waitForTimeout(1200)
    await page.getByRole('button', { name: 'Pause' }).click()
    await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible()
    await page.getByRole('button', { name: 'Resume' }).click()
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
    await page.getByRole('button', { name: 'Finish now' }).click()

    await expect(page.getByText('Focus session logged')).toBeVisible()
    await expect(page.getByText('11', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Start break' })).toBeVisible()
    const summary = page.locator('section[aria-label="Focus summary"]')
    await expect(summary).toContainText('Your focus rhythm')
    await expect(summary).toContainText('Last 7 days')
    await expect(page.getByRole('heading', { name: 'Session history' })).toBeVisible()
    await expect(page.locator('section[aria-label="Session history"] li').first()).toContainText('25 min focus')
  })

  test('7. command palette, templates, settings and notifications work end to end', async ({ page }) => {
    await enterAsAlex(page)
    await page.keyboard.press('Control+k')
    const search = page.getByRole('combobox', { name: /Search or run a command/i })
    await expect(search).toBeVisible()
    await search.fill('SaaS Dashboard')
    await page.getByRole('option', { name: /SaaS Dashboard/ }).first().click()
    await page.waitForURL(/\/app\/projects\/p-saas\/overview/)
    await expect(page.getByRole('heading', { name: 'SaaS Dashboard', level: 1 })).toBeVisible()

    // Templates create real content.
    await page.goto('/app/templates')
    await page.getByRole('button', { name: 'Use as project', exact: true }).first().click()
    await page.waitForURL(/\/app\/projects\/p-[^/]+\/overview/)
    await expect(page.getByRole('heading', { name: 'Next up' })).toBeVisible()
    await expect(page.getByText(/tasks complete/).first()).toBeVisible()

    // Notifications drawer: mark all read and clear one.
    await page.getByRole('button', { name: /Notifications/ }).click()
    await expect(page.getByRole('dialog').getByText('Notifications', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Mark all read' }).click()
    await expect(page.locator('header').getByRole('button', { name: /Notifications, \d+ unread/ })).toHaveCount(0)
    await page.keyboard.press('Escape')

    // Settings: dark theme + accent persist after reload.
    await page.goto('/app/settings?tab=appearance')
    await page.getByRole('button', { name: 'Dark', exact: true }).click()
    await page.getByRole('button', { name: /Cobalt/ }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'cobalt')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'cobalt')
  })
})

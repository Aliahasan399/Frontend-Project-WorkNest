import { test, expect, type Page } from '@playwright/test'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const axePath = require.resolve('axe-core/axe.min.js')

interface AxeViolation {
  id: string
  impact: string | null
  help: string
  nodes: Array<{ target: string[]; failureSummary?: string }>
}

interface AxeWindow extends Window {
  axe: {
    run: (
      context: Document,
      options: { runOnly: { type: 'tag'; values: string[] } },
    ) => Promise<{ violations: AxeViolation[] }>
  }
}

async function expectNoAxeViolations(page: Page, label: string) {
  await page.waitForTimeout(350)
  await page.addScriptTag({ path: axePath })
  const violations = await page.evaluate(async () => {
    const result = await (window as unknown as AxeWindow).axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    })
    return result.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.map((node) => ({
        target: node.target.join(' '),
        failureSummary: node.failureSummary?.replace(/\s+/g, ' ').slice(0, 260),
      })),
    }))
  })
  expect(violations, `axe-core WCAG A/AA violations on ${label}`).toEqual([])
}

test.describe('axe-core accessibility regression smoke', () => {
  test('core views, dialogs, dark theme and command palette have zero WCAG A/AA violations', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/')
    await expectNoAxeViolations(page, 'welcome')

    await page.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
    await page.waitForURL('**/app')
    const skip = page.getByRole('button', { name: 'Skip tour' })
    await skip.waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined)
    if (await skip.isVisible().catch(() => false)) await skip.click()
    await expect(page.locator('main h1')).toContainText('Alex')
    await expectNoAxeViolations(page, 'dashboard')

    const views: Array<[string, string, number?]> = [
      ['/app/projects/p-web/board', 'kanban board'],
      ['/app/projects/p-web/board?task=t-web-4', 'task detail drawer'],
      ['/app/documents/doc-web-brief', 'document editor'],
      ['/app/whiteboards/wb-homepage', 'whiteboard editor'],
      ['/app/mindmaps/mm-site', 'mind map editor'],
      ['/app/calendar', 'calendar'],
      ['/app/focus', 'focus'],
      ['/app/habits', 'habits'],
      ['/app/settings?tab=data', 'settings data'],
    ]
    for (const [route, label, delay] of views) {
      await page.goto(route)
      if (delay) await page.waitForTimeout(delay)
      await expectNoAxeViolations(page, label)
    }

    await page.goto('/app/settings?tab=appearance')
    await page.getByRole('button', { name: 'Dark', exact: true }).click()
    await expectNoAxeViolations(page, 'settings dark theme')

    await page.goto('/app')
    await expect(page.locator('main h1')).toContainText('Alex')
    await page.keyboard.press('Control+k')
    await expect(page.getByRole('combobox', { name: /Search or run a command/i })).toBeVisible()
    await expectNoAxeViolations(page, 'command palette')
    await page.keyboard.press('Escape')

    await page.goto('/app/projects?new=1')
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectNoAxeViolations(page, 'create project dialog')
  })
})

// Runs axe-core (WCAG 2.2 A/AA tags) against key WorkNest routes.
// Usage: node scripts/axe-audit.mjs [baseUrl] [--json path]
import { createRequire } from 'node:module'
import { writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const require = createRequire(import.meta.url)
const axePath = require.resolve('axe-core/axe.min.js')
const rawBaseUrl = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'http://127.0.0.1:4173'
const baseUrl = rawBaseUrl.replace(/\/+$/, '')
const jsonFlag = process.argv.indexOf('--json')
const jsonPath = jsonFlag >= 0 ? process.argv[jsonFlag + 1] : null

const routes = [
  ['/app', 'Dashboard'],
  ['/app/my-day', 'My Day'],
  ['/app/projects', 'Projects'],
  ['/app/projects/p-web/overview', 'Project overview'],
  ['/app/projects/p-web/board', 'Kanban board'],
  ['/app/projects/p-web/board?task=t-web-4', 'Task detail drawer'],
  ['/app/projects/p-web/list', 'Project list'],
  ['/app/documents', 'Documents'],
  ['/app/documents/doc-web-brief', 'Document editor'],
  ['/app/whiteboards', 'Whiteboards'],
  ['/app/whiteboards/wb-homepage', 'Whiteboard editor'],
  ['/app/mindmaps', 'Mind maps'],
  ['/app/mindmaps/mm-site', 'Mind map editor'],
  ['/app/calendar', 'Calendar'],
  ['/app/focus', 'Focus'],
  ['/app/habits', 'Habits'],
  ['/app/templates', 'Templates'],
  ['/app/workspaces', 'Workspaces'],
  ['/app/activity', 'Activity'],
  ['/app/settings', 'Settings'],
  ['/app/about', 'Technical overview'],
]

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await context.newPage()

async function audit(label) {
  await page.waitForTimeout(350)
  await page.addScriptTag({ path: axePath })
  const result = await page.evaluate(async () => {
    const output = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    })
    return output.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      helpUrl: violation.helpUrl,
      nodes: violation.nodes.map((node) => ({
        target: node.target.join(' '),
        summary: node.failureSummary?.replace(/\s+/g, ' ').slice(0, 240),
      })),
    }))
  })
  return { label, violations: result }
}

const report = []

await page.goto(`${baseUrl}/`)
await page.waitForTimeout(500)
report.push(await audit('Welcome (/ route, signed out)'))

await page.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
await page.waitForURL('**/app')
const skip = page.getByRole('button', { name: 'Skip tour' })
await skip.waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined)
if (await skip.isVisible().catch(() => false)) await skip.click()

for (const [route, label] of routes) {
  await page.goto(`${baseUrl}${route}`)
  // On GitHub Pages a direct nested request is answered by 404.html and client-restored;
  // wait for the clean route URL before auditing so lazy content has mounted.
  const expectedPath = new URL(route, 'https://example.invalid').pathname
  await page
    .waitForFunction((path) => window.location.pathname.endsWith(path), expectedPath, { timeout: 5000 })
    .catch(() => undefined)
  await page.waitForTimeout(route.includes('whiteboards/wb') || route.includes('mindmaps/mm') ? 1100 : 600)
  if (route.includes('?task=')) {
    const close = page.getByRole('button', { name: 'Close task details' })
    // Keep the drawer open for the audit; it is opened from the URL query.
    await close.waitFor({ state: 'visible', timeout: 3000 }).catch(() => undefined)
  }
  report.push(await audit(label))
}

// Dialogs and overlays
await page.goto(`${baseUrl}/app`)
await page.waitForTimeout(500)
await page.keyboard.press('Control+k')
await page.getByRole('combobox', { name: /Search or run a command/i }).waitFor({ state: 'visible' })
report.push(await audit('Command palette (open)'))
await page.keyboard.press('Escape')

await page.goto(`${baseUrl}/app/projects?new=1`)
await page.getByRole('dialog').waitFor({ state: 'visible' })
report.push(await audit('Create project dialog'))
await page.keyboard.press('Escape')

await page.goto(`${baseUrl}/app/settings?tab=appearance`)
await page.waitForTimeout(400)
await page.getByRole('button', { name: 'Dark', exact: true }).click()
await page.waitForTimeout(250)
report.push(await audit('Settings — dark theme'))

let total = 0
for (const entry of report) {
  total += entry.violations.length
  if (entry.violations.length === 0) {
    console.log(`PASS  ${entry.label}`)
  } else {
    console.log(`FAIL  ${entry.label} — ${entry.violations.length} rule${entry.violations.length === 1 ? '' : 's'}`)
    for (const violation of entry.violations) {
      console.log(`      [${violation.impact}] ${violation.id}: ${violation.help} (${violation.nodes.length} node${violation.nodes.length === 1 ? '' : 's'})`)
      for (const node of violation.nodes.slice(0, 3)) {
        console.log(`        - ${node.target}`)
        console.log(`          ${node.summary}`)
      }
    }
  }
}
console.log(`\nAudited ${report.length} views; ${total} rule violation group${total === 1 ? '' : 's'}.`)
if (jsonPath) await writeFile(jsonPath, JSON.stringify({ generatedAt: new Date().toISOString(), baseUrl, report }, null, 2))

await browser.close()
process.exitCode = total > 0 ? 1 : 0

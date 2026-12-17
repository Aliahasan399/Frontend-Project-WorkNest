// Captures README screenshots from a fresh browser profile.
// Usage: npm run dev (in another terminal), then `node scripts/capture-screenshots.mjs`.
import { mkdir } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:5173'
const outDir = 'docs/screenshots'
await mkdir(outDir, { recursive: true })

const browser = await chromium.launch()

async function enterAsAlex(page) {
  await page.goto(`${baseUrl}/`)
  await page.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
  await page.waitForURL('**/app')
  const skip = page.getByRole('button', { name: 'Skip tour' })
  await skip.waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined)
  if (await skip.isVisible().catch(() => false)) {
    await skip.click()
    await skip.waitFor({ state: 'hidden' }).catch(() => undefined)
  }
}

const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const page = await desktop.newPage()
await page.goto(`${baseUrl}/`)
await page.waitForTimeout(700)
await page.screenshot({ path: `${outDir}/welcome.png` })

await page.getByRole('checkbox', { name: /Show the guided tour after entering/i }).click()
await page.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
await page.waitForURL('**/app')
await page.waitForTimeout(1300)
await page.screenshot({ path: `${outDir}/dashboard.png` })

const shots = [
  ['/app/projects/p-web/board', 'board', 1300],
  ['/app/whiteboards/wb-homepage', 'whiteboard', 1800],
  ['/app/documents/doc-web-brief', 'document', 1500],
  ['/app/calendar', 'calendar', 1200],
  ['/app/mindmaps/mm-site', 'mindmap', 2000],
  ['/app/focus', 'focus', 1200],
  ['/app/my-day', 'myday', 1200],
  ['/app/templates', 'templates', 1200],
  ['/app/settings?tab=appearance', 'settings', 1000],
  ['/app/projects/p-web/overview', 'project-overview', 1200],
]
for (const [route, name, delay] of shots) {
  await page.goto(`${baseUrl}${route}`)
  await page.waitForTimeout(delay)
  await page.screenshot({ path: `${outDir}/${name}.png` })
}
await desktop.close()

const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const mobilePage = await mobile.newPage()
await mobilePage.goto(`${baseUrl}/`)
await mobilePage.waitForTimeout(600)
await mobilePage.screenshot({ path: `${outDir}/mobile-welcome.png` })
await mobilePage.getByRole('button', { name: /Enter as Alex Morgan/i }).click()
await mobilePage.waitForURL('**/app')
const skip = mobilePage.getByRole('button', { name: 'Skip tour' })
await skip.waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined)
if (await skip.isVisible().catch(() => false)) await skip.click()
await mobilePage.waitForTimeout(1200)
await mobilePage.screenshot({ path: `${outDir}/mobile-dashboard.png` })
await mobile.close()

await browser.close()
console.log(`Saved screenshots to ${outDir}`)

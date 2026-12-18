// Generates PNG brand assets (Open Graph cover, PWA icons, Apple touch icon) from the SVG sources.
// Usage: node scripts/generate-brand-assets.mjs
import { readFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const brandDirectory = 'public'

async function renderSvgToPng(page, svgMarkup, width, height, outFile, options = {}) {
  await page.setViewportSize({ width, height })
  await page.setContent(
    `<!doctype html><html><head><style>
      html, body { margin: 0; width: 100%; height: 100%; background: transparent; overflow: hidden; }
      svg { display: block; width: ${width}px; height: ${height}px; }
      ${options.background ? `body { background: ${options.background}; }` : ''}
    </style></head><body>${svgMarkup}</body></html>`,
  )
  await page.screenshot({ path: `${brandDirectory}/${outFile}`, omitBackground: !options.background })
  console.log(`wrote ${brandDirectory}/${outFile} (${width}x${height})`)
}

const [faviconSvg, ogSvg] = await Promise.all([
  readFile(`${brandDirectory}/favicon.svg`, 'utf8'),
  readFile(`${brandDirectory}/og-cover.svg`, 'utf8'),
])

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 1 })

await renderSvgToPng(page, ogSvg, 1200, 630, 'og-cover.png')
await renderSvgToPng(page, faviconSvg, 192, 192, 'icon-192.png')
await renderSvgToPng(page, faviconSvg, 512, 512, 'icon-512.png')
await renderSvgToPng(page, faviconSvg, 180, 180, 'apple-touch-icon.png')

// Maskable icon: full-bleed background with the mark scaled into the safe zone.
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#14211d"/>
  <g transform="translate(128 128) scale(4)">
    <path d="M16 24.5 32 16l16 8.5v15L32 48l-16-8.5v-15Z" fill="none" stroke="#8ee0c8" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M23 28.5 32 33l9-4.5v9L32 42l-9-4.5v-9Z" fill="#f3c878"/>
    <circle cx="32" cy="24" r="3.2" fill="#fcfbf7"/>
  </g>
</svg>`
await renderSvgToPng(page, maskable, 512, 512, 'icon-maskable-512.png')

await browser.close()

// Summarises the production build in dist/: raw and compressed sizes per asset.
// Usage: npm run build && node scripts/analyze-bundle.mjs [--json path]
import { readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { join, extname } from 'node:path'
import { gzipSync, brotliCompressSync } from 'node:zlib'

const assetsDir = 'dist/assets'
const files = (await readdir(assetsDir)).filter((name) => ['.js', '.css'].includes(extname(name)))

const rows = []
for (const name of files) {
  const filePath = join(assetsDir, name)
  const buffer = await readFile(filePath)
  rows.push({
    file: name,
    type: extname(name).slice(1),
    rawBytes: (await stat(filePath)).size,
    gzipBytes: gzipSync(buffer, { level: 9 }).length,
    brotliBytes: brotliCompressSync(buffer).length,
  })
}
rows.sort((a, b) => b.rawBytes - a.rawBytes)

const sum = (items, key) => items.reduce((total, item) => total + item[key], 0)
const js = rows.filter((row) => row.type === 'js')
const css = rows.filter((row) => row.type === 'css')
const summary = {
  generatedAt: new Date().toISOString(),
  totals: {
    files: rows.length,
    rawBytes: sum(rows, 'rawBytes'),
    gzipBytes: sum(rows, 'gzipBytes'),
    brotliBytes: sum(rows, 'brotliBytes'),
    jsRawBytes: sum(js, 'rawBytes'),
    jsGzipBytes: sum(js, 'gzipBytes'),
    jsBrotliBytes: sum(js, 'brotliBytes'),
    cssRawBytes: sum(css, 'rawBytes'),
    cssGzipBytes: sum(css, 'gzipBytes'),
    cssBrotliBytes: sum(css, 'brotliBytes'),
  },
  entry: rows.find((row) => /^index-.*\.js$/.test(row.file)) ?? null,
  largest: rows.slice(0, 15),
  assets: rows,
}

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} kB`
console.log(`Bundle assets: ${rows.length} files (${js.length} JS, ${css.length} CSS)`)
console.log(`Total: ${kb(summary.totals.rawBytes)} raw | ${kb(summary.totals.gzipBytes)} gzip | ${kb(summary.totals.brotliBytes)} brotli`)
console.log(`JS:    ${kb(summary.totals.jsRawBytes)} raw | ${kb(summary.totals.jsGzipBytes)} gzip | ${kb(summary.totals.jsBrotliBytes)} brotli`)
console.log(`CSS:   ${kb(summary.totals.cssRawBytes)} raw | ${kb(summary.totals.cssGzipBytes)} gzip | ${kb(summary.totals.cssBrotliBytes)} brotli`)
if (summary.entry) {
  console.log(`Entry: ${summary.entry.file} — ${kb(summary.entry.rawBytes)} raw | ${kb(summary.entry.gzipBytes)} gzip | ${kb(summary.entry.brotliBytes)} brotli`)
}
console.log('\nLargest assets:')
for (const row of summary.largest) {
  console.log(`${row.file.padEnd(58)} ${kb(row.rawBytes).padStart(10)} raw  ${kb(row.gzipBytes).padStart(10)} gzip`)
}

const jsonFlag = process.argv.indexOf('--json')
if (jsonFlag >= 0 && process.argv[jsonFlag + 1]) {
  await writeFile(process.argv[jsonFlag + 1], JSON.stringify(summary, null, 2))
  console.log(`\nSaved JSON summary to ${process.argv[jsonFlag + 1]}`)
}

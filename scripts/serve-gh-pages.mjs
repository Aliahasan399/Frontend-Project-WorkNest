// Minimal GitHub Pages simulator for local production testing:
// - serves dist/ only under /Frontend-Project-WorkNest/ (project-site base path)
// - serves dist/404.html with HTTP 404 for unknown paths, matching GitHub Pages SPA fallback behavior
// Usage: node scripts/serve-gh-pages.mjs   (env GH_PAGES_PORT, default 4180)
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve, sep } from 'node:path'

const HOST = '127.0.0.1'
const PORT = Number(process.env.GH_PAGES_PORT ?? 4180)
const BASE_PATH = '/Frontend-Project-WorkNest/'
const BASE_WITHOUT_SLASH = BASE_PATH.slice(0, -1)
const DIST_DIR = resolve('dist')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
}

function contentType(filePath) {
  const dot = filePath.lastIndexOf('.')
  return MIME[filePath.slice(dot).toLowerCase()] ?? 'application/octet-stream'
}

function sendFile(res, filePath, status = 200, method = 'GET') {
  res.writeHead(status, {
    'Content-Type': contentType(filePath),
    'Content-Length': statSync(filePath).size,
    'Cache-Control': 'no-store',
  })
  if (method === 'HEAD') {
    res.end()
    return
  }
  createReadStream(filePath).pipe(res)
}

const server = createServer((req, res) => {
  const method = req.method ?? 'GET'
  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' })
    res.end('Method Not Allowed')
    return
  }

  let pathname
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', `http://${HOST}`).pathname)
  } catch {
    res.writeHead(400)
    res.end('Bad Request')
    return
  }

  if (pathname === BASE_WITHOUT_SLASH) {
    res.writeHead(301, { Location: BASE_PATH })
    res.end()
    return
  }

  const fallbackPath = resolve(DIST_DIR, '404.html')
  if (!pathname.startsWith(BASE_PATH)) {
    if (existsSync(fallbackPath)) {
      sendFile(res, fallbackPath, 404, method)
    } else {
      res.writeHead(404)
      res.end('Not Found')
    }
    return
  }

  const relative = pathname.slice(BASE_PATH.length)
  let filePath = resolve(DIST_DIR, relative === '' ? 'index.html' : relative)
  if (filePath !== DIST_DIR && !filePath.startsWith(`${DIST_DIR}${sep}`)) {
    res.writeHead(403)
    res.end('Forbidden')
    return
  }
  if (existsSync(filePath) && statSync(filePath).isDirectory()) {
    filePath = resolve(filePath, 'index.html')
  }
  if (existsSync(filePath) && statSync(filePath).isFile()) {
    sendFile(res, filePath, 200, method)
    return
  }

  if (existsSync(fallbackPath)) {
    sendFile(res, fallbackPath, 404, method)
  } else {
    res.writeHead(404)
    res.end('Not Found')
  }
})

server.listen(PORT, HOST, () => {
  console.log(`GitHub Pages emulator serving ${DIST_DIR} at http://${HOST}:${PORT}${BASE_PATH}`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0))
  })
}

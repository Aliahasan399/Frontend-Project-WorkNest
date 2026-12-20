/**
 * Base-path helpers for hosting variants:
 * - Vercel / Netlify / local preview: BASE_URL = '/'
 * - GitHub Pages project site: BASE_URL = '/Frontend-Project-WorkNest/'
 */
export const GITHUB_PAGES_REDIRECT_KEY = 'worknest:gh-pages-redirect'

export function normalizeBaseUrl(rawBase: string): string {
  const withLeadingSlash = rawBase.startsWith('/') ? rawBase : `/${rawBase}`
  return withLeadingSlash.endsWith('/') ? withLeadingSlash : `${withLeadingSlash}/`
}

export function toRouterBasename(baseUrl: string): string {
  // Keep the trailing slash: React Router 7 handles it in stripBasename/prependBasename
  // and the app root URL stays /Frontend-Project-WorkNest/ instead of losing the slash.
  return normalizeBaseUrl(baseUrl)
}

export const APP_BASE_URL = normalizeBaseUrl(import.meta.env.BASE_URL || '/')

export function appAssetUrl(path: string, baseUrl: string = APP_BASE_URL): string {
  return `${normalizeBaseUrl(baseUrl)}${path.replace(/^\/+/, '')}`
}

export const ROUTER_BASENAME = toRouterBasename(APP_BASE_URL)
export const SERVICE_WORKER_URL = appAssetUrl('sw.js')
export const SERVICE_WORKER_SCOPE = APP_BASE_URL

/**
 * 404.html on GitHub Pages redirects to the project base after storing the original
 * route. Only same-origin absolute paths are accepted; protocol-relative URLs and
 * external URLs are rejected so this cannot become an open redirect.
 */
export function resolveGitHubPagesRestore(baseUrl: string, route: string): string | null {
  if (!route.startsWith('/') || route.startsWith('//')) return null
  const normalized = normalizeBaseUrl(baseUrl)
  if (route === '/') return normalized
  return `${normalized.slice(0, -1)}${route}`
}

export function consumeGitHubPagesRedirect(): void {
  try {
    const pending = window.sessionStorage.getItem(GITHUB_PAGES_REDIRECT_KEY)
    if (!pending) return
    window.sessionStorage.removeItem(GITHUB_PAGES_REDIRECT_KEY)
    const target = resolveGitHubPagesRestore(APP_BASE_URL, pending)
    if (target) window.history.replaceState(null, '', target)
  } catch {
    // sessionStorage/history can be unavailable in hardened browser modes; the app
    // still opens at the project base in that case.
  }
}

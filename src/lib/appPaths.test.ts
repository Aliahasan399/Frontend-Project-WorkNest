import { describe, expect, it } from 'vitest'
import {
  appAssetUrl,
  normalizeBaseUrl,
  resolveGitHubPagesRestore,
  toRouterBasename,
} from './appPaths'

describe('appPaths base-path helpers', () => {
  it('normalizes root and GitHub Pages project bases', () => {
    expect(normalizeBaseUrl('/')).toBe('/')
    expect(normalizeBaseUrl('/Frontend-Project-WorkNest')).toBe('/Frontend-Project-WorkNest/')
    expect(normalizeBaseUrl('/Frontend-Project-WorkNest/')).toBe('/Frontend-Project-WorkNest/')
    expect(normalizeBaseUrl('Frontend-Project-WorkNest/')).toBe('/Frontend-Project-WorkNest/')
  })

  it('builds React Router basenames with the trailing slash preserved', () => {
    expect(toRouterBasename('/')).toBe('/')
    expect(toRouterBasename('/Frontend-Project-WorkNest')).toBe('/Frontend-Project-WorkNest/')
    expect(toRouterBasename('/Frontend-Project-WorkNest/')).toBe('/Frontend-Project-WorkNest/')
  })

  it('builds asset URLs inside the active base path', () => {
    expect(appAssetUrl('sw.js', '/')).toBe('/sw.js')
    expect(appAssetUrl('/favicon.svg', '/')).toBe('/favicon.svg')
    expect(appAssetUrl('sw.js', '/Frontend-Project-WorkNest/')).toBe('/Frontend-Project-WorkNest/sw.js')
    expect(appAssetUrl('/manifest.webmanifest', '/Frontend-Project-WorkNest')).toBe(
      '/Frontend-Project-WorkNest/manifest.webmanifest',
    )
  })

  it('restores clean GitHub Pages deep links and rejects external redirect targets', () => {
    expect(resolveGitHubPagesRestore('/Frontend-Project-WorkNest/', '/app/projects/p-web/board?task=t-web-4')).toBe(
      '/Frontend-Project-WorkNest/app/projects/p-web/board?task=t-web-4',
    )
    expect(resolveGitHubPagesRestore('/Frontend-Project-WorkNest/', '/app/settings?tab=data#storage')).toBe(
      '/Frontend-Project-WorkNest/app/settings?tab=data#storage',
    )
    expect(resolveGitHubPagesRestore('/', '/app/documents/doc-web-brief')).toBe('/app/documents/doc-web-brief')
    expect(resolveGitHubPagesRestore('/Frontend-Project-WorkNest/', '/')).toBe('/Frontend-Project-WorkNest/')
    expect(resolveGitHubPagesRestore('/Frontend-Project-WorkNest/', '//evil.example/app')).toBeNull()
    expect(resolveGitHubPagesRestore('/Frontend-Project-WorkNest/', 'https://evil.example/app')).toBeNull()
    expect(resolveGitHubPagesRestore('/Frontend-Project-WorkNest/', 'app/no-leading-slash')).toBeNull()
  })
})

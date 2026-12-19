import { defineConfig, devices } from '@playwright/test'

// Runs the GitHub Pages-specific suite against a local simulator of the project-site
// base path /Frontend-Project-WorkNest/ (404.html fallback, HTTP 404 semantics) or
// against the real deployment when PLAYWRIGHT_BASE_URL is set.
const externalBaseUrl = process.env.PLAYWRIGHT_BASE_URL
const localPort = Number(process.env.GH_PAGES_PORT ?? 4180)
const localBaseUrl = `http://127.0.0.1:${localPort}/Frontend-Project-WorkNest/`
const baseURL = externalBaseUrl
  ? externalBaseUrl.endsWith('/')
    ? externalBaseUrl
    : `${externalBaseUrl}/`
  : localBaseUrl

export default defineConfig({
  testDir: './e2e',
  testMatch: /github-pages\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    acceptDownloads: true,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: externalBaseUrl
    ? undefined
    : {
        command: 'node scripts/serve-gh-pages.mjs',
        url: localBaseUrl,
        reuseExistingServer: false,
        timeout: 30_000,
        env: { ...process.env, GH_PAGES_PORT: String(localPort) },
      },
})

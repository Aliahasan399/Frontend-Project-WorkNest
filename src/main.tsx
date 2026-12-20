import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts.css'
import './index.css'
import App from './App'
import { SERVICE_WORKER_SCOPE, SERVICE_WORKER_URL, consumeGitHubPagesRedirect } from './lib/appPaths'

// Restore a GitHub Pages 404.html deep-link redirect before the router mounts.
consumeGitHubPagesRedirect()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Register the offline app-shell service worker in production builds only.
// The URL and scope follow Vite's base path, so a GitHub Pages project site registers
// /Frontend-Project-WorkNest/sw.js scoped to /Frontend-Project-WorkNest/ (never root).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(SERVICE_WORKER_URL, { scope: SERVICE_WORKER_SCOPE }).catch(() => {
      // Offline shell is a progressive enhancement; the app still works online.
    })
  })
}

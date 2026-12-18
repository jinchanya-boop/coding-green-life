import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// After a new version is deployed, a tab that was already open asks for page
// files that no longer exist. Reload once to pick up the new version
// (progress is safe: it is kept in this browser and on the server).
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('cgl_reloaded_at') || 0)
  if (Date.now() - last < 30_000) return // already tried — don't loop
  event.preventDefault()
  sessionStorage.setItem('cgl_reloaded_at', String(Date.now()))
  window.location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

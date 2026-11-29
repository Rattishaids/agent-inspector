import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import '@fontsource-variable/inter'
import './readability.css'
import './v2/v2.css'
import './v2/neural.css'
const App = lazy(import.meta.env.MODE === 'replay' ? () => import('./fulfilment/Replay') : () => import('./App'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<div role="status" className="callout">Loading Agent Inspector…</div>}><App /></Suspense>
  </StrictMode>,
)

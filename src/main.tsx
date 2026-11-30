import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import '@fontsource-variable/inter'
import './readability.css'
import './v2/v2.css'
import './v2/neural.css'
import './console-material.css'
const App = lazy(import.meta.env.MODE === 'replay' || import.meta.env.MODE === 'judging'
  ? window.location.hash === '#emergent'
    ? () => import('./emergent/CollectiveLab').then(({CollectiveLab})=>({default:()=> <main className="ec-hosted">
      <header><a className="text-button" href="./">Agent Inspector home</a><h1>Recorded collective intelligence lab</h1></header>
      <CollectiveLab recordingOnly />
    </main>}))
    : () => import('./fulfilment/Replay')
  : () => import('./App'))

const JudgingAccess = import.meta.env.MODE === 'judging'
  ? lazy(() => import('./auth/JudgingAccess')) : undefined

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<div role="status" className="callout">Loading Agent Inspector…</div>}>
      {JudgingAccess ? <JudgingAccess><App /></JudgingAccess> : <App />}
    </Suspense>
  </StrictMode>,
)

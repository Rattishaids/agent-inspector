import { useState } from 'react'
import { Cpu } from 'lucide-react'
import { inspectDeviceSupport, safeInferenceError } from '../lib/firebase'
import { initializeInspector, initializePlainLocalControl, requireInspectorReadiness, runPlainLocalControl } from './assessmentClient'
import { withAssessmentDeadline } from './assessmentDeadline'

const modelDownloadTimeoutMs = 35 * 60_000

export function LocalAssessmentProbe({disabled, launch}: {
  disabled: boolean; launch: () => Promise<unknown>
}) {
  const [busy, setBusy] = useState(false)
  const [availability, setAvailability] = useState<{ browser: string; standard: string; session: string }>()
  const [message, setMessage] = useState('')
  const [plainProof, setPlainProof] = useState<{source: string; ms: number}>()
  async function checkProfile() {
    const [standard, session] = await Promise.all([inspectDeviceSupport(), inspectDeviceSupport(true)])
    setAvailability({browser:session.browser,standard:standard.availability,session:session.availability})
  }
  async function act(work: () => Promise<void>) {
    setBusy(true)
    setMessage('')
    try { await work() } catch (error) {
      setMessage(safeInferenceError(error))
      await checkProfile()
    } finally {
      setBusy(false)
    }
  }
  const progress = (value: number) => setMessage('Preparing Chrome model · ' + Math.round(value * 100) + '%')
  async function verify() {
    const started = performance.now()
    // Start preparation in the click handler and give the one-time Chrome download
    // its own window. The local control and assessment keep their shorter inference deadlines.
    const models = Promise.all([initializeInspector('ONLY_ON_DEVICE', progress), initializePlainLocalControl(progress)])
    await withAssessmentDeadline(() => models, modelDownloadTimeoutMs)
    setMessage('Running Firebase local text control…')
    const result = await runPlainLocalControl()
    setPlainProof({source:result.source,ms:Math.round(performance.now() - started)})
    if (result.source !== 'ON_DEVICE') throw new Error('The plain-text control did not report ON_DEVICE.')
    await launch()
    setMessage('Mission started. Follow the structured receipt in the Inspector review panel.')
  }
  return <details className="fx-builder fx-local-probe">
    <summary><Cpu size={13}/> On-device verification</summary>
    <p>Verify plain Firebase text and one structured mission receipt using ONLY_ON_DEVICE. The workflow reserves zero cloud attempts.</p>
    <button className="button primary" type="button" disabled={busy || disabled} onClick={() => void act(verify)}>
      Verify on-device Inspector
    </button>
    <div className="fx-sandbox-controls">
      <button className="button secondary" type="button" disabled={busy || disabled} onClick={() => void act(checkProfile)}>Check Chrome profile</button>
      <button className="button secondary" type="button" disabled={busy || disabled} onClick={() => void act(async () => {
        const started = performance.now()
        const prepared = initializePlainLocalControl(progress)
        await withAssessmentDeadline(() => prepared, modelDownloadTimeoutMs)
        setMessage('Running Firebase local text control…')
        const result = await runPlainLocalControl()
        setPlainProof({source:result.source,ms:Math.round(performance.now() - started)})
        await checkProfile()
        setMessage('')
      })}>Run plain-text control</button>
      <button className="button secondary" type="button" disabled={busy || disabled || plainProof?.source !== 'ON_DEVICE'} onClick={() => void act(async () => {
        await initializeInspector('ONLY_ON_DEVICE', progress)
        await requireInspectorReadiness()
        await launch()
        setMessage('Mission started. Read the Inspector assessment during operator review before restoring the role.')
      })}>Run on-device receipt test</button>
    </div>
    {availability && <p>{availability.browser} · Default {availability.standard} · Inspector text session {availability.session}</p>}
    {plainProof && <p role="status">Plain-text SDK source {plainProof.source} · {plainProof.ms} ms including preparation</p>}
    {message && <p role="status">{message}</p>}
  </details>
}

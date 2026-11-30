import { useState } from 'react'
import { publicNotes } from './assessmentCases'
import { assessPublicNote, canRunPublicAssessment, judgingConfigured } from './publicAssessmentClient'
import type { PublicMode, PublicReceipt } from './publicAssessmentClient'

const outcomes: Record<PublicReceipt['status'], string> = {
  complete:'Assessment completed',
  budget:'This browser has used its daily assessment attempt.',
  attestation:'Production App Check did not verify this attempt.',
  provider:'The SDK returned no usable receipt. The attempt stays counted.',
  'invalid-output':'The SDK returned a source and the classification did not match the response schema.',
  unavailable:'This origin or browser cannot run the public assessment.',
}

export default function PublicAssessment() {
  const [caseId, setCaseId] = useState(publicNotes[0].id)
  const [mode, setMode] = useState<PublicMode>('PREFER_ON_DEVICE')
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState<PublicReceipt>()
  const note = publicNotes.find(sample => sample.id === caseId)!
  const available = canRunPublicAssessment()
  return <section className="fx-intel" aria-label="Live synthetic assessment">
    <h3>Live synthetic assessment</h3>
    <p>Choose a public synthetic example. Local first uses a ready built-in model on supported desktop Chrome. If the model is unavailable, this public example can run in the cloud. Cloud only works without local model preparation.</p>
    <p>Production App Check verifies the client. Firebase enforces shared project and model quotas. This demo reserves one attempt per browser per rolling day.</p>
    {!available && <p role="status">{judgingConfigured ? 'Open the configured HTTPS judging origin to run inference.' : 'Production App Check configuration is pending.'}</p>}
    <div className="fx-sandbox-controls">
      <label>Synthetic handoff<select value={caseId} disabled={busy} onChange={e => {setCaseId(e.target.value);setReceipt(undefined)}}>
        {publicNotes.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
      <label>Assessment inference<select disabled={busy} value={mode} onChange={event => {setMode(event.target.value as PublicMode);setReceipt(undefined)}}>
        <option value="PREFER_ON_DEVICE">Local first · cloud fallback</option><option value="ONLY_IN_CLOUD">Cloud only</option>
      </select></label>
      <button className="button secondary" type="button" disabled={!available || busy} onClick={() => {
        setBusy(true);setReceipt(undefined)
        void assessPublicNote(note.id,mode).then(setReceipt).finally(() => setBusy(false))
      }}>{busy ? 'Assessing…' : 'Assess synthetic handoff'}</button>
    </div>
    <p>{note.evidence}</p><blockquote>{note.note}</blockquote>
    {receipt && <div role="status" className="fx-sandbox-result">
      <strong>{receipt.source === 'ON_DEVICE' ? 'On-device assessment — Gemini Nano'
        : receipt.source === 'IN_CLOUD' ? 'Cloud assessment — Gemini' : 'Inspector advisory assessment'}</strong>
      <p>{outcomes[receipt.status]}</p>
      {receipt.source === 'ON_DEVICE' && <p>The SDK reports that the synthetic note was assessed locally on this device.</p>}
      {receipt.source === 'IN_CLOUD' && <p>The SDK reports that Firebase cloud inference assessed the public synthetic note.</p>}
      <p>{receipt.mode} → {receipt.source} · {receipt.latencyMs.toLocaleString()} ms{receipt.model && ` · ${receipt.model}`}</p>
      {receipt.result && <>
        <p>Classification · {receipt.result.classification.replaceAll('-', ' ')} · stated uncertainty {receipt.result.uncertainty}</p>
        <p>Recommendation · {receipt.result.recommendation.replaceAll('-', ' ')}</p>
        <p>Fixture label · {note.expected.replaceAll('-', ' ')} · {receipt.result.classification===note.expected ? 'Matches label' : 'Differs from label'}</p>
      </>}
    </div>}
    <small>This hosted assessment offers advice for fixed public cases. The independent local Inspector owns enforcement and recovery. Its private assessment path runs on-device only.</small>
  </section>
}

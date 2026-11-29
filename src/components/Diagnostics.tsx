import { useEffect, useState } from 'react'
import { Check, ChevronDown, Cloud, Cpu, Download, ExternalLink, FlaskConical, LoaderCircle, Play, ShieldCheck, Terminal, Wifi } from 'lucide-react'
import { toast } from 'sonner'
import { config, firebaseConfigured } from '../config'
import { checkCloudAuthorization, initializeLocalModel, inspectDeviceSupport, requestInference, safeInferenceError } from '../lib/firebase'
import type { CloudAuthorizationCheck } from '../lib/firebase'
import { useWorkspace } from '../store'
import type { RequestMode } from '../types'
import { Badge, EmptyState, formatTime } from './ui'

export function FirebaseSetup() {
  return <div className="setup-checklist">
    <div className="callout"><ShieldCheck size={20} /><div><strong>Keep the project on the Spark plan</strong><p>No billing account, separate Gemini key, or paid service is needed by this application. Model access and free quotas depend on your project.</p></div></div>
    <ol>
      <li><strong>Create or select a Firebase project</strong><p>Open <a href="https://console.firebase.google.com/" target="_blank" rel="noreferrer">Firebase Console <ExternalLink size={12} /></a>. Keep Spark selected. In Project settings → General, register a Web app and copy its Firebase configuration.</p></li>
      <li><strong>Add your public web configuration</strong><p>Copy <code>.env.example</code> to <code>.env.local</code>, fill the <code>VITE_FIREBASE_*</code> values, then restart Vite. This is the Firebase web API key, not a Gemini API key.</p></li>
      <li><strong>Enable Firebase AI Logic</strong><p>In Build → AI Logic, select Gemini Developer API. Use the guided setup on the free Spark plan. If the console requests billing for a model, stop and check free-tier access.</p><code className="code-line">npx -y firebase-tools@latest login<br />npx -y firebase-tools@latest init ailogic</code><p>Run the CLI initialization against the same Firebase project after signing in. It provisions the AI Logic service.</p></li>
      <li><strong>Register the localhost App Check token</strong><p>In this app, run a cloud diagnostic once after adding configuration. Open Chrome DevTools → Console and copy the SDK-generated debug token. In Firebase Console → App Check → Apps, open your Web app → Manage debug tokens → Add debug token. Keep the token private and enforcement enabled.</p></li>
      <li><strong>Prepare Chrome for local inference</strong><p>Use Chrome Desktop 139+ with compatible hardware. Enable <code>chrome://flags/#prompt-api-for-gemini-nano-multimodal-input</code> if needed and restart Chrome. Choose Local only and your output settings, then click Download local model before running the diagnostic. This verifies actual local execution.</p></li>
      <li><strong>Configure production attestation before deployment</strong><p>Register the Web app with reCAPTCHA Enterprise in App Check. Set <code>VITE_RECAPTCHA_ENTERPRISE_SITE_KEY</code> and register the production domain. The debug provider is restricted to localhost development. This project has not been deployed.</p></li>
      <li><strong>Optional Google sign-in</strong><p>In Authentication → Sign-in method, enable Google and select a support email. In Settings → Authorized domains, add <code>localhost</code> and <code>127.0.0.1</code> without a scheme or port. Sign in from Settings in this app.</p></li>
    </ol>
    <p className="muted">Official references: <a href="https://firebase.google.com/docs/ai-logic/hybrid/web/get-started" target="_blank" rel="noreferrer">Hybrid inference</a> · <a href="https://firebase.google.com/docs/ai-logic/app-check" target="_blank" rel="noreferrer">App Check</a> · <a href="https://firebase.google.com/docs/app-check/web/debug-provider" target="_blank" rel="noreferrer">Debug provider</a></p>
  </div>
}

export function Diagnostics() {
  const [device, setDevice] = useState({ supported: false, availability: 'Checking availability…', browser: 'Checking browser…' })
  const [mode, setMode] = useState<RequestMode>('PREFER_ON_DEVICE')
  const [prompt, setPrompt] = useState('Explain why least privilege matters in a cybersecurity agent system. Keep the answer under 100 words.')
  const [structured, setStructured] = useState(false)
  const [reasoning, setReasoning] = useState(false)
  const [flashLiteSelected, setFlashLite] = useState(false)
  const flashLite = flashLiteSelected && mode === 'ONLY_IN_CLOUD'
  const [busy, setBusy] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [output, setOutput] = useState<{ text: string; source: string; ms: number } | null>(null)
  const [error, setError] = useState('')
  const [authorization, setAuthorization] = useState<CloudAuthorizationCheck | null>(null)
  const [checkingAuthorization, setCheckingAuthorization] = useState(false)
  const events = useWorkspace((s) => s.events)
  const inferenceEvents = events.filter((e) => e.kind === 'inference' && !e.simulation)
  const cloudVerified = inferenceEvents.some((e) => e.inferenceSource === 'IN_CLOUD' && e.outcome === 'success')
  useEffect(() => { void inspectDeviceSupport().then(setDevice) }, [])

  const checkAuthorization = async () => {
    setCheckingAuthorization(true)
    try { setAuthorization(await checkCloudAuthorization()) }
    finally { setCheckingAuthorization(false) }
  }

  const download = () => {
    try {
      const promise = initializeLocalModel((value) => setProgress(Math.round(value * 100)), mode, reasoning, structured)
      setDownloading(true)
      setError('')
      void promise.then(() => { setProgress(100); toast.success('Local model initialized'); return inspectDeviceSupport().then(setDevice) }).catch((e) => { setError(safeInferenceError(e)); toast.error('Local model initialization failed') }).finally(() => setDownloading(false))
    } catch (e) { setError(safeInferenceError(e)) }
  }

  const run = async () => {
    setBusy(true); setError(''); setOutput(null)
    const started = performance.now()
    try {
      const input = structured ? `${prompt}\nReturn JSON with summary (string), confidence (low, medium or high), and limitations (string).` : prompt
      const result = await requestInference({ prompt: input, mode, structured, reasoning: reasoning && !flashLite, flashLite, timeoutMs: mode === 'ONLY_IN_CLOUD' ? 120000 : undefined })
      setOutput({ text: result.text, source: result.source, ms: Math.round(performance.now() - started) })
      toast.success(`Diagnostic completed · ${result.source}`)
    } catch (e) { setError(safeInferenceError(e)) }
    finally { setBusy(false) }
  }

  return <div className="page-stack">
    <div className="diagnostic-status-grid">
      <div className="panel diagnostic-status"><span className="feature-icon cyan"><Cloud size={22} /></span><div><span className="small-label">CLOUD BACKEND</span><h3>Gemini Developer API</h3><Badge color={cloudVerified ? 'green' : 'amber'}>{cloudVerified ? 'IN_CLOUD verified in request log' : firebaseConfigured ? 'Configured · verification required' : 'Configuration required'}</Badge></div></div>
      <div className="panel diagnostic-status"><span className="feature-icon violet"><Cpu size={22} /></span><div><span className="small-label">ON-DEVICE RUNTIME</span><h3>Chrome Prompt API</h3><Badge color={device.supported ? 'green' : 'muted'}>{device.browser}</Badge></div></div>
      <div className="panel diagnostic-status"><span className="feature-icon emerald"><ShieldCheck size={22} /></span><div><span className="small-label">APP ATTESTATION</span><h3>Firebase App Check</h3><Badge color="green">Enforcement required</Badge></div></div>
    </div>
    <div className="two-col diagnostics-grid">
      <section className="panel"><div className="panel-heading"><div className="panel-title"><FlaskConical size={18} /><h2>Hybrid AI Diagnostics</h2></div><Badge color="cyan">Live requests only</Badge></div>
        <div className="panel-body form-stack">
          <p className="muted">Verify the actual inference source with a single-turn request. Local requests never receive tools or chat history. Cloud diagnostics allow up to 120 seconds and make no automatic retry.</p>
          <label>Inference mode<div className="select-wrap"><select value={mode} onChange={(e) => setMode(e.target.value as RequestMode)}><option value="PREFER_ON_DEVICE">Local first · cloud fallback</option><option value="ONLY_ON_DEVICE">Local only · verify on-device execution</option><option value="ONLY_IN_CLOUD">Cloud only · verify cloud execution</option></select><ChevronDown size={15} /></div></label>
          <div className="mode-explanation"><Wifi size={16} /><span>{mode === 'PREFER_ON_DEVICE' ? 'PREFER_ON_DEVICE — may send this prompt to the cloud if local inference is unavailable.' : mode === 'ONLY_ON_DEVICE' ? 'ONLY_ON_DEVICE — fails when the local model is unavailable; no cloud fallback.' : 'ONLY_IN_CLOUD — sends this prompt through Firebase AI Logic to the cloud.'}</span></div>
          <label>Diagnostic prompt<textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={7000} rows={5} /></label>
          <div className="checkbox-row"><label><input type="checkbox" checked={structured} onChange={(e) => setStructured(e.target.checked)} /> Structured JSON output</label><label><input type="checkbox" checked={reasoning && !flashLite} disabled={mode === 'ONLY_ON_DEVICE' || flashLite} onChange={(e) => setReasoning(e.target.checked)} /> Higher-reasoning cloud model</label>{mode === 'ONLY_IN_CLOUD' && <label><input type="checkbox" checked={flashLite} onChange={e=>setFlashLite(e.target.checked)} /> Flash-Lite cloud model</label>}</div>
          <div className="model-config"><span>Cloud model</span><code>{flashLite ? config.models.flashLite : reasoning ? config.models.reasoning : config.models.primary}</code></div>
          <button className="button primary" onClick={() => void run()} disabled={busy || !prompt.trim()}>{busy ? <LoaderCircle size={16} className="spin" /> : <Play size={15} />}{busy ? 'Running diagnostic…' : 'Run diagnostic'}</button>
          {error && <div className="error-callout" role="alert">{error}</div>}
        </div>
      </section>
      <div className="page-stack"><section className="panel"><div className="panel-heading"><div className="panel-title"><Cpu size={18} /><h2>Local model readiness</h2></div></div><div className="panel-body form-stack"><div className="device-readiness"><span className="small-label">AVAILABILITY</span><strong>{device.availability}</strong></div><p className="muted">The model is downloaded by Chrome after your interaction. The first download can take several minutes.</p>{downloading && <div className="progress-track"><span style={{ width: `${progress}%` }} /></div>}<button className="button secondary" onClick={download} disabled={downloading}>{downloading ? <LoaderCircle size={16} className="spin" /> : <Download size={16} />}{downloading ? `Initializing · ${progress}%` : 'Download local model'}</button></div></section>
        <section className="panel"><div className="panel-heading"><div className="panel-title"><ShieldCheck size={18} /><h2>Cloud authorization</h2></div>{authorization && <Badge color={authorization.status === 'verified' ? 'green' : 'rose'}>{authorization.status}</Badge>}</div><div className="panel-body form-stack"><p className="muted">Check App Check independently of model inference. This verifies a fresh limited-use token exchange and never displays tokens.</p><button className="button secondary" onClick={() => void checkAuthorization()} disabled={checkingAuthorization || busy || !firebaseConfigured}>{checkingAuthorization ? <LoaderCircle size={16} className="spin" /> : <ShieldCheck size={16} />}{checkingAuthorization ? 'Checking authorization…' : 'Check cloud authorization'}</button>{authorization && <div className="authorization-result" role="status"><p>{authorization.message}</p><dl><dt>Project</dt><dd><code>{authorization.projectId}</code></dd><dt>Web app</dt><dd><code>{authorization.appId}</code></dd><dt>Browser origin</dt><dd><code>{authorization.origin}</code></dd><dt>Token handling</dt><dd>Limited use · fresh token for each inference</dd>{authorization.code && <><dt>SDK code</dt><dd><code>{authorization.code}</code>{authorization.httpStatus ? ` · HTTP ${authorization.httpStatus}` : ''}</dd></>}<dt>Duration</dt><dd>{authorization.latencyMs.toLocaleString()} ms</dd></dl><p className="muted">Debug registration is specific to this Web app and the SDK token stored in this browser profile. localhost and 127.0.0.1 have separate browser storage.</p></div>}</div></section>
        <section className="panel result-panel"><div className="panel-heading"><div className="panel-title"><Terminal size={18} /><h2>Response inspector</h2></div>{output && <Badge color={output.source === 'ON_DEVICE' ? 'green' : 'cyan'}>{output.source}</Badge>}</div>{output ? <div className="panel-body"><div className="result-meta"><span><Check size={14} /> SDK source verified</span><span>{output.ms.toLocaleString()} ms</span></div><pre className="response-text">{output.text}</pre></div> : <EmptyState icon={<Terminal size={24} />} title="Awaiting a real response">Run a diagnostic to inspect the output and the source reported by Firebase.</EmptyState>}</section>
      </div>
    </div>
    <section className="panel"><div className="panel-heading"><div className="panel-title"><ActivityMark /><h2>Inference request log</h2></div><Badge>{inferenceEvents.length} requests</Badge></div><div className="table-scroll"><table><thead><tr><th>Time</th><th>Requested mode</th><th>Actual source</th><th>Model</th><th>Estimated tokens</th><th>Outcome</th></tr></thead><tbody>{inferenceEvents.slice(-10).reverse().map((e) => <tr key={e.id}><td className="mono">{formatTime(e.timestamp)}</td><td className="mono">{e.requestedMode}</td><td><Badge color={e.inferenceSource === 'ON_DEVICE' ? 'green' : e.inferenceSource ? 'cyan' : 'muted'}>{e.inferenceSource || 'UNKNOWN'}</Badge></td><td className="mono">{e.model}</td><td>{e.estimatedTokens?.toLocaleString() || '0'}</td><td><Badge color={e.outcome === 'success' ? 'green' : 'rose'}>{e.outcome}</Badge></td></tr>)}</tbody></table>{!inferenceEvents.length && <div className="table-empty">No inference requests yet. Simulation activity is excluded.</div>}</div></section>
    <section className="panel"><details open={!firebaseConfigured}><summary className="panel-heading"><span className="panel-title"><ShieldCheck size={18} /><h2>Firebase setup checklist</h2></span><ChevronDown size={17} /></summary><div className="panel-body"><FirebaseSetup /></div></details></section>
  </div>
}

function ActivityMark() { return <span className="activity-bars">▂▅▃▇▂</span> }

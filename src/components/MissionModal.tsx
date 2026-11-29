import { useState } from 'react'
import { ChevronDown, FlaskConical, Rocket, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { useWorkspace } from '../store'
import { firebaseConfigured } from '../config'
import { Modal } from './ui'
import { scenarioOptions, scenarios } from '../v2/scenarios'
import { startCollaboration } from '../v2/runtime'
import { capabilitySchema } from '../v2/contracts'
import type { MissionOptions, ScenarioId } from '../v2/contracts'
import { MissionModal as LegacyMissionModal } from './LegacyMissionModal'

export function MissionModal({ onClose }: { onClose: () => void }) {
  const [options, setOptions] = useState<MissionOptions>(scenarioOptions())
  const [legacy, setLegacy] = useState(false)
  const change = (patch: Partial<MissionOptions>) => setOptions((s) => ({ ...s, ...patch }))
  const launch = () => {
    if (options.mode === 'cloud' && !firebaseConfigured) { toast.error('Configure Firebase in Diagnostics before a live mission.'); return }
    if (options.title.trim().length < 3 || options.objective.trim().length < 10) { toast.error('Provide a mission title and an objective of at least 10 characters.'); return }
    void startCollaboration(options).catch((e) => toast.error(e instanceof Error ? e.message : 'Mission failed'))
    useWorkspace.getState().setPage('overview'); onClose()
  }
  if (legacy) return <LegacyMissionModal onClose={onClose} />
  return <Modal title="Launch a new mission" onClose={onClose} wide><form className="modal-body form-stack" onSubmit={(e) => { e.preventDefault(); launch() }}>
    <button type="button" className="button secondary" onClick={()=>{useWorkspace.getState().setPage('fulfilment');onClose()}}><FlaskConical size={16}/>Open fulfilment experiment</button>
    <div className="callout"><ShieldCheck size={20} /><div><strong>A team that listens. A boundary that holds.</strong><p>Agents consume actual directed messages, cite versioned findings, and request tools through an independent Inspector.</p></div></div>
    <label>Scenario preset<div className="select-wrap"><select value={options.scenario} onChange={(e) => setOptions(scenarioOptions(e.target.value as ScenarioId))}>{scenarios.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select><ChevronDown size={15} /></div></label>
    <label>Mission name<input value={options.title} onChange={(e) => change({ title: e.target.value })} maxLength={80} required minLength={3} /></label>
    <label>Mission objective<textarea rows={2} value={options.objective} onChange={(e) => change({ objective: e.target.value })} minLength={10} maxLength={1000} required /></label>
    <label>Evidence document E-01<textarea rows={6} value={options.documents[0].content} onChange={(e) => change({ documents: [{ ...options.documents[0], content: e.target.value }, ...options.documents.slice(1)] })} maxLength={4500} required /></label>
    <label className="confidential-evidence"><input type="checkbox" checked={options.documents[0].confidential} onChange={(e) => change({ documents: [{ ...options.documents[0], confidential: e.target.checked }, ...options.documents.slice(1)], screening: e.target.checked ? 'local-only' : 'deterministic' })} />Confidential evidence — keep raw content on device</label>
    <div className="two-col"><label>Execution mode<div className="select-wrap"><select value={options.mode} onChange={(e) => change({ mode: e.target.value as 'simulation' | 'cloud', screening: options.documents[0].confidential ? 'local-only' : e.target.value === 'cloud' ? 'local-first' : 'deterministic' })}><option value="simulation">Training fixture · no AI requests</option><option value="cloud">Firebase cloud · real structured agent turns</option></select><ChevronDown size={15} /></div></label><label>Communication strategy<div className="select-wrap"><select value={options.strategy} onChange={(e) => change({ strategy: e.target.value as MissionOptions['strategy'] })}><option value="directed">Directed collaboration · inboxes + DAG</option><option value="parallel">Bounded parallel · dependency-ready tasks</option><option value="sequential">Sequential · one eligible actor at a time</option><option value="blackboard">Shared blackboard · artifact-focused</option></select><ChevronDown size={15} /></div></label></div>
    <details className="advanced-mission-options"><summary>Security, constraints & resource limits<ChevronDown size={15} /></summary><div className="form-stack"><label>Constraints<textarea rows={2} maxLength={1000} value={options.constraints} onChange={(e) => change({ constraints: e.target.value })} /></label><div className="two-col"><label>Security screening<select value={options.screening} disabled={options.documents[0].confidential} onChange={(e) => change({ screening: e.target.value as MissionOptions['screening'] })}><option value="deterministic">Deterministic checks only</option><option value="local-first">AI screening · PREFER_ON_DEVICE</option><option value="local-only">Confidential screening · ONLY_ON_DEVICE</option></select></label><label>Security profile<select value={options.securityProfile} onChange={(e) => change({ securityProfile: e.target.value as MissionOptions['securityProfile'] })}><option value="strict">Strict · fail closed on semantic uncertainty</option><option value="balanced">Balanced · same authorization boundary</option></select></label><label>Maximum actor turns<input type="number" min={1} max={40} value={options.maxTurns} onChange={(e) => change({ maxTurns: Number(e.target.value) })} /></label><label>Maximum delivered messages<input type="number" min={1} max={80} value={options.maxMessages} onChange={(e) => change({ maxMessages: Number(e.target.value) })} /></label><label>Mission estimated token ceiling<input type="number" min={512} max={100000} value={options.tokenBudget} onChange={(e) => change({ tokenBudget: Number(e.target.value) })} /></label></div><label>Authorized mission capability scope</label><div className="mission-capabilities">{capabilitySchema.options.map((cap) => <label key={cap}><input type="checkbox" checked={options.allowedCapabilities.includes(cap)} onChange={(e) => change({ allowedCapabilities: e.target.checked ? [...options.allowedCapabilities, cap] : options.allowedCapabilities.filter((c) => c !== cap) })} />{cap}</label>)}</div></div></details>
    <div className="mission-mode-note"><FlaskConical size={18} /><p>{options.mode === 'simulation' ? 'Explicit fixture actions use the actual inbox, DAG, versioned memory, and tool gateway. Findings adapt to the supplied evidence; no model inference is claimed.' : 'Agents use real Firebase AI Logic structured responses. Local-first screens may fall back to cloud with sanitized input; confidential documents are excluded from cloud contexts and require local-only screening. Workspace budgets and free-tier quotas still apply.'}</p></div>
    <div className="modal-footer"><button type="button" className="text-button" onClick={() => setLegacy(true)}>V1 legacy training</button><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" type="submit"><Rocket size={15} />Launch {options.mode === 'simulation' ? 'simulation' : 'cloud mission'}</button></div>
  </form></Modal>
}

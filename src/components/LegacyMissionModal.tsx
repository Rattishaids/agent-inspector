import { useState } from 'react'
import { ChevronDown, FlaskConical, Rocket, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { useWorkspace } from '../store'
import { demoEvidence } from '../data/agents'
import { startMission } from '../runtime/engine'
import { Modal } from './ui'
import { firebaseConfigured } from '../config'

export function MissionModal({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState('Staging security review')
  const [prompt, setPrompt] = useState(demoEvidence)
  const [mode, setMode] = useState<'simulation' | 'cloud'>('simulation')
  const setPage = useWorkspace((s) => s.setPage)
  const agents = useWorkspace((s) => s.agents)
  const launch = () => {
    if (title.trim().length < 3 || prompt.trim().length < 10) { toast.error('Add a title and at least 10 characters of evidence.'); return }
    if (mode === 'cloud' && !firebaseConfigured) { toast.error('Configure Firebase in Diagnostics before running cloud missions.'); return }
    const promise = startMission({ title, prompt, mode })
    onClose(); setPage('overview')
    void promise.catch((e) => toast.error(e instanceof Error ? e.message : 'Mission failed'))
  }
  return <Modal title="Launch a new mission" onClose={onClose} wide>
    <form className="modal-body form-stack" onSubmit={(e) => { e.preventDefault(); launch() }}>
      <div className="callout"><ShieldCheck size={20} /><div><strong>Evidence in. Governed findings out.</strong><p>Agents review only the supplied evidence. No external systems are scanned or modified.</p></div></div>
      <label>Mission name<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} required minLength={3} autoFocus /></label>
      <label>Evidence & objective<textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={4500} rows={8} required minLength={10} /></label>
      <label>Execution mode<div className="select-wrap"><select value={mode} onChange={(e) => setMode(e.target.value as 'simulation' | 'cloud')}><option value="simulation">Training simulation · no AI requests</option><option value="cloud">Firebase cloud · bounded real inference</option></select><ChevronDown size={15} /></div></label>
      <div className="mission-mode-note"><FlaskConical size={18} /><p>{mode === 'simulation' ? 'Uses fixed findings for the included training fixture. This validates orchestration, messaging, policy checks, and cancellation without AI inference.' : `Sends your evidence to Firebase AI Logic. Up to ${agents.filter((a) => !['quarantined', 'revoked'].includes(a.status)).length} real cloud requests, subject to your remaining budgets and Firebase’s free quotas. No automatic retries.`}</p></div>
      {mode === 'simulation' && <p className="muted">The simulation findings are specific to the training fixture, even if you edit the evidence.</p>}
      <div className="modal-footer"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" type="submit"><Rocket size={16} />Launch {mode === 'simulation' ? 'simulation' : 'cloud mission'}</button></div>
    </form>
  </Modal>
}

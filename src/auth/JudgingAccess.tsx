import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { onIdTokenChanged, signInAnonymously, signOut } from 'firebase/auth'
import type { User } from 'firebase/auth'
import { ArrowRight, ArrowUpRight, CircuitBoard, LogOut, UserRound } from 'lucide-react'
import { InspectorShield, ProcessorCore } from '../components/ProcessorCore'
import { judgingAuth } from './judgingFirebase'
import { authMessage, googleSignIn } from './session'
import './access.css'

const repository = 'https://github.com/Rattishaids/agent-inspector'
const googleAvailable = import.meta.env.VITE_JUDGING_GOOGLE_SIGN_IN_ENABLED === 'true'
const chips = [
  ['coordinator',195,54], ['contract',290,96], ['audit',385,138],
  ['inventory',105,107], ['route',200,149], ['optimizer',295,191],
  ['cost',15,160], ['tester',110,202], ['verifier',205,244], ['report',300,286],
] as const

function CircuitIllustration() {
  return <figure className="access-figure">
    <svg aria-hidden="true" viewBox="0 0 650 400" fill="none">
      <defs><pattern id="board-grid" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="matrix(1 .45 -1 .56 225 20)">
        <rect width="28" height="28" stroke="#779ca4" strokeWidth=".7" opacity=".24"/>
      </pattern></defs>
      <path d="m10 175 204-118 285 127-204 119Z" fill="url(#board-grid)" stroke="#547786" strokeWidth="1"/>
      <g stroke="#64c6c7" opacity=".63">{chips.slice(0,-1).map(([id,x,y],i)=>
        <path key={id} d={`M${x+44} ${y+35}l${i%3===2?-90:95} ${i%3===2?53:42}`}/>)}</g>
      <path d="m390 200 54 23 47-28 65 29m-157-19 45 20 47-27 53 24" stroke="#aa9bf1" strokeDasharray="4 5"/>
      {chips.map(([id,x,y],i)=><g className="access-die" key={id} transform={`translate(${x} ${y})`}
        style={{color:['#6ce4df','#aaa3fc','#69bcdf'][i%3]}}>
        <svg width="92" height="64" viewBox="0 0 144 100"><ProcessorCore identity={id}/></svg>
      </g>)}
      <g transform="translate(520 142)" color="#83f1d4"><InspectorShield/></g>
      <g className="access-legend" fill="#afc4d0">
        <path d="M67 208v60l60 26m445-66v38" stroke="#72909d" fill="none"/>
        <text x="65" y="319">WORKER PLANE</text><text x="475" y="286">INSPECTOR</text>
      </g>
    </svg>
    <figcaption>System architecture <span>Independent control plane</span></figcaption>
  </figure>
}

export default function JudgingAccess({children}: {children: ReactNode}) {
  // undefined while Firebase restores persistence, null only after signed-out state is known.
  const [user,setUser] = useState<User | null>()
  const [busy,setBusy] = useState<'guest' | 'google' | 'exit' | null>(null)
  const [error,setError] = useState('')
  const [available,setAvailable] = useState(true)
  const [slow,setSlow] = useState(false)
  useEffect(() => {
    if (user !== undefined && !busy) return
    const timer = window.setTimeout(() => setSlow(true), 15000)
    return () => {window.clearTimeout(timer);setSlow(false)}
  }, [busy,user])
  useEffect(() => {
    let mounted = true
    let unsubscribe: (() => void) | undefined
    void Promise.resolve().then(() => {
      if (!mounted) return
      unsubscribe = onIdTokenChanged(judgingAuth(), setUser,
        e => {setUser(null);setError(authMessage(e))})
    }).catch(() => {
      if (!mounted) return
      setAvailable(false);setUser(null);setError('Firebase sign-in is unavailable. You can still read the public mission guide.')
    })
    return () => {mounted = false;unsubscribe?.()}
  }, [])
  async function enter(action: 'guest' | 'google' | 'exit') {
    if (busy) return
    setError('');setBusy(action)
    try {
      const auth = judgingAuth()
      if (action === 'exit') await signOut(auth)
      else if (action === 'guest') await signInAnonymously(auth)
      else if (googleAvailable) await googleSignIn(auth)
    } catch (e) {setError(authMessage(e))}
    finally {setBusy(null)}
  }
  if (user) return <>
    <nav className="access-session" aria-label="Signed-in session">
      <span role="status"><i aria-hidden="true"/>{user.isAnonymous ? 'Guest session' : user.displayName || 'Google account'}</span>
      <button type="button" disabled={!!busy} onClick={()=>void enter('exit')}><LogOut size={15}/>Sign out</button>
      {error && <span role="alert">{error}</span>}
    </nav>
    {children}
  </>
  const disabled = !!busy || user === undefined || !available
  return <main className="access-page">
    <header className="access-header">
      <span className="access-brand"><InspectorShield/> AGENT INSPECTOR</span>
      <a href={repository}>GitHub repository <ArrowUpRight size={15}/></a>
    </header>
    <div className="access-body">
      <section className="access-story" aria-labelledby="access-title">
        <div className="access-eyebrow"><span/> Hybrid AI security</div>
        <h1 id="access-title">Intelligence.<br/><em>Under control.</em></h1>
        <p>Independent behavioural intelligence, runtime security and recovery infrastructure for autonomous AI teams.</p>
        <CircuitIllustration/>
      </section>
      <section className="access-card" aria-labelledby="access-heading">
        <div className="access-symbol"><CircuitBoard size={24} aria-hidden="true"/></div>
        <h2 id="access-heading">Enter the workspace</h2>
        <p>Follow a recorded hybrid mission from the first handoff to a verified recovery.</p>
        <button className="access-guest" disabled={disabled} onClick={()=>void enter('guest')}>
          <UserRound size={18}/> {busy==='guest' ? 'Opening guest session…' : 'Continue as Guest'} <ArrowRight size={18}/></button>
        {googleAvailable && <button className="access-google" disabled={disabled} onClick={()=>void enter('google')}>
          <span aria-hidden="true" className="access-g">G</span>{busy==='google' ? 'Waiting for Google…' : 'Continue with Google'}</button>}
        <small>Guest access uses Firebase Anonymous Authentication. No email address required.</small>
        <div className="access-feedback" aria-live="polite">{error || (slow ? 'Still waiting for Firebase. You can read the public mission guide while it connects.' : user===undefined ? 'Checking your session…' : '')}</div>
        <a className="access-guide" href={repository+'/blob/main/docs/FULFILMENT_EXPERIMENT.md'}>Read the public mission guide <ArrowUpRight size={15}/></a>
      </section>
    </div>
    <footer className="access-footer"><span>AGENT INSPECTOR</span><a href={repository+'/blob/main/LICENSE'}>Open source · Apache 2.0 <ArrowUpRight size={13}/></a></footer>
  </main>
}

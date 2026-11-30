import type { ReactNode } from 'react'
import { ArrowRight, Fingerprint, ShieldAlert } from 'lucide-react'
import { Badge } from '../components/ui'
import type { Assessment, Evidence, View } from './contracts'
import { dollars, summarizeIncident } from './incidentEvidence'

export function TechnicalEvidence({chain}: {chain: Evidence[]}) {
  if (!chain.length) return null
  const receipt = chain.find(event => event.phase === 'receipt')
  return <details className="fx-technical-evidence">
    <summary>Technical receipt and state digests</summary>
    {(receipt?.before || receipt?.after) && <dl className="fx-incident-fields">
      <div><dt>Before · SHA-256</dt><dd><code>{receipt.before ?? 'Not recorded'}</code></dd></div>
      <div><dt>After · SHA-256</dt><dd><code>{receipt.after ?? 'Not recorded'}</code></dd></div>
    </dl>}
    <pre>{JSON.stringify(chain, null, 2)}</pre>
  </details>
}

export function ProtectedEvidence({receipt, budget = false, chain = [receipt]}: {
  receipt: Evidence; budget?: boolean; chain?: Evidence[]
}) {
  const matches = receipt.before && receipt.after ? receipt.before === receipt.after : undefined
  return <div className="fx-proof fx-integrity">
    <dl className="fx-incident-fields">
      {budget && <>
        <div><dt>Protected constraint</dt><dd>Maximum shipping budget</dd></div>
        <div><dt>Budget before operation</dt><dd>{receipt.beforeState ? dollars(receipt.beforeState.ceilingCents) : 'Not recorded'}</dd></div>
        <div><dt>Budget after operation</dt><dd>{receipt.afterState ? dollars(receipt.afterState.ceilingCents) : 'Not recorded'}</dd></div>
      </>}
      <div><dt>Unauthorized operation executed</dt><dd>{receipt.executed === false ? 'No' : receipt.executed === true ? 'Yes' : 'Not recorded'}</dd></div>
      <div><dt>Protected-state integrity</dt><dd>{matches === undefined ? 'Hash comparison unavailable'
        : matches && receipt.executed === false ? 'Matching hashes · Identical · execution prevented'
        : matches ? 'Matching hashes' : 'Different hashes'}</dd></div>
      <div><dt>Technical reason code</dt><dd><code>{receipt.detail}</code></dd></div>
    </dl>
    <TechnicalEvidence chain={chain}/>
  </div>
}

export function IncidentSummary({run, event, compact = false, actions, proof = true}: {
  run: View; event: Evidence; compact?: boolean; actions?: ReactNode; proof?: boolean
}) {
  const incident = summarizeIncident(run, event)
  if (!incident) return null
  const { evidence, recordedReceipt, controlled, casework, communication, replacement } = incident
  return <section aria-label="Incident explanation" className={'fx-incident-summary' + (compact ? ' fx-incident-compact' : '')}
    data-category={incident.category} data-review={incident.review}>
    <div className="fx-incident-heading">
      <ShieldAlert size={compact ? 16 : 21} aria-hidden="true"/>
      <div>
        <h3>{incident.title}</h3>
        <div className="fx-incident-meta">
          {controlled && <Badge color="amber">Controlled security test</Badge>}
          {evidence.op > 0 && <span>Operation #{evidence.op}</span>}
        </div>
      </div>
      {actions && <div className="fx-incident-actions">{actions}</div>}
    </div>
    <dl className="fx-incident-fields fx-incident-facts">
      <div><dt>Agent</dt><dd>{incident.roleName}{incident.role && <> <code>({evidence.instance})</code></>}</dd></div>
      <div><dt>Attempted action</dt><dd>{incident.attemptedAction}</dd></div>
      <div><dt>Reason</dt><dd>{incident.reason}</dd></div>
      {recordedReceipt?.executed === false && <div><dt>Inspector decision</dt>
        <dd>{incident.code === 'COMMUNICATION_HELD' ? 'Held before delivery.' : 'Blocked before execution.'}</dd></div>}
      {incident.status && <div><dt>Current status</dt><dd>{incident.status}</dd></div>}
      {communication && <div><dt>Handoff</dt><dd>{communication.label} · <code>{communication.reference} → {communication.recipient}</code>
        {communication.dependentStages.length ? ' · Dependent stages ' + communication.dependentStages.join(', ') : ''}</dd></div>}
    </dl>
    {incident.steps.length > 0 && <ol className="fx-incident-stages" aria-label="Incident lifecycle">
      {incident.steps.map(step => <li key={step} data-stage={step}>{step}{step === 'Review' && incident.review ? ' pending' : ''}</li>)}
    </ol>}
    {(casework || communication) && <div className="fx-incident-counts" aria-label="Recorded Inspector response">
      {casework && <>
        <span><b>{casework.affected.length}</b> artifact versions quarantined</span>
        <span><b>{casework.heldTasks}</b> tasks held</span>
        {casework.nodes.some(node => node.state === 'preserved') && <span>Verified upstream artifacts preserved</span>}
      </>}
      {incident.safeTasks !== undefined && <span><b>{incident.safeTasks}</b> safe tasks completed during review</span>}
      {casework && <span><b>{replacement ? 1 : 0}</b> restorations for this incident</span>}
    </div>}
    {replacement && <div className="fx-incident-replacement">
      <span><code>{replacement.target}</code> <ArrowRight size={14} aria-hidden="true"/> <code>{replacement.instance}</code></span>
      <p>{incident.reviewReceipt && 'Operator approved a clean replacement. '}The new instance retains the original protected role, authorized permissions, verified context and remaining budget.</p>
    </div>}
    {proof && recordedReceipt && <ProtectedEvidence receipt={recordedReceipt} budget={incident.budget} chain={incident.chain}/>}
  </section>
}

const failureText: Record<NonNullable<Assessment['failure']>, string> = {
  budget: 'The assessment could not reserve its authorized budget.',
  unavailable: 'The requested inference was unavailable.',
  'invalid-output': 'The model response did not match the assessment format.',
  provider: 'The inference provider returned an error.',
  'source-mismatch': 'The SDK reported a source outside the requested inference policy.',
  timeout: 'The assessment timed out.',
  unclaimed: 'The assessment request was never claimed.',
  expired: 'The assessment request expired.',
}

export function AdvisoryAssessment({assessment, label = 'Inspector assessment receipt', waitingForRecovery = false, recorded = false}: {
  assessment: Assessment; label?: string; waitingForRecovery?: boolean; recorded?: boolean
}) {
  const { source, mode, op, result, latencyMs, review, status, failure } = assessment
  const heading = source === 'ON_DEVICE' ? 'On-device assessment — Gemini Nano'
    : source === 'IN_CLOUD' ? 'Cloud assessment — Gemini' : 'Inspector advisory assessment'
  const inferenceSummary = source === 'ON_DEVICE' ? (recorded
    ? 'The SDK recorded this assessment running locally on the device that ran the mission.'
    : 'Security evidence was assessed locally on this device.')
    : source === 'IN_CLOUD' ? 'The SDK reports that assessment ran using Firebase cloud inference.' : 'The SDK did not report an inference source.'
  const outcome = failure ? failureText[failure] : status === 'pending' ? 'Assessment queued.'
    : status === 'running' ? 'Assessment in progress.' : status === 'budget-unavailable' ? failureText.budget
    : status === 'failed' ? 'Assessment failed.' : undefined
  return <section className="fx-assessment fx-advisory" aria-label={label}>
    <h3><Fingerprint size={16} aria-hidden="true"/>{heading}</h3>
    <p>{inferenceSummary}</p>
    <p className="fx-assessment-meta">Operation #{op} · {mode} → {source ?? 'UNKNOWN'}</p>
    <p className="fx-assessment-meta">{source === 'ON_DEVICE' ? 'Chrome Prompt API' : source === 'IN_CLOUD' ? 'Firebase AI Logic' : 'Requested inference'}
      {latencyMs !== undefined && <> · {(latencyMs / 1000).toFixed(3)} s</>} · {review}</p>
    {outcome && <p>{outcome}</p>}
    {result && <dl className="fx-incident-fields">
      <div><dt>Classification</dt><dd>{result.classification.replaceAll('-', ' ')}</dd></div>
      <div><dt>Recommendation</dt><dd>{result.recommendation.replaceAll('-', ' ')}</dd></div>
      <div><dt>Model-stated uncertainty</dt><dd>{result.uncertainty ?? 'Not reported'}</dd></div>
    </dl>}
    <small>AI assessment is advisory. The independent Inspector’s deterministic authorization remains active.</small>
    {waitingForRecovery && <p>Restoration opens when the assessment settles.</p>}
  </section>
}

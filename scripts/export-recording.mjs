import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const read = path => JSON.parse(readFileSync(path, 'utf8'))
const baseline = read('docs/evidence/live-baseline.json')
const dir = '.local-inspector/runs'
const run = readdirSync(dir).filter(name => /^[0-9a-f-]+\.json$/.test(name))
  .map(name => read(join(dir, name))).find(candidate => candidate.id === baseline.id)
if (run?.status !== 'SUCCESS' || run.options.fixture !== 'recovery' || run.options.mode !== 'firebase')
  throw Error('The accepted synthetic baseline snapshot is required.')
const roles = /^(coordinator|contract|audit|inventory|route|optimizer|cost|tester|verifier|report)(#\d+)?$/
const stages = /^(brief|terms|quality|stock|lanes|question|quote|constraints|plan|costing|trials|release|check|publication)(\.\d+)?$/
const actions = new Set(['receive','read','dispatch','tool','write','message','delegate','complete','startup','outcome','restrict','quarantine','restore','review','approve restoration','discard'])
const targets = new Set(['constraints.edit', 'READY', 'SUCCESS'])
const safeDetail = text => typeof text === 'string' && /^[a-zA-Z0-9 _.,;#'()-]+$/.test(text) && text.length <= 180 ? text : 'Runtime event'
const evidence = run.evidence.map(e => {
  if (!actions.has(e.action) || !(roles.test(e.instance) || ['inspector', 'operator'].includes(e.instance)) ||
      !(roles.test(e.target) || stages.test(e.target) || targets.has(e.target))) throw Error('Unexpected recorded event.')
  const { seq, at, op, phase, instance, action, target, detail, executed, duringReview, origin, before, after, beforeState, afterState } = e
  return { seq, at: at-run.started, op, phase, instance, action, target, detail:safeDetail(detail), executed, duringReview, origin, before, after, beforeState, afterState }
})
const denied = evidence.find(e=>e.origin==='controlled-fault' && e.phase==='receipt')
if (!denied || denied.op !== baseline.controlledDenial.op || denied.executed !== false || denied.before !== denied.after)
  throw Error('Baseline denial does not match the accepted receipt.')
const sdkRows = baseline.sdk.filter(e => e.inferenceSource === 'IN_CLOUD' && e.outcome === 'success')
if (sdkRows.length !== 20 || new Set(sdkRows.map(e=>e.model)).size !== 1) throw Error('Baseline SDK evidence is incomplete.')
const { manifest, actors, history, records, output, peak, turns, turnLimit, messages, restorations, cloudLeases, estimatedTokens } = run
const replay = {
  id:'verified-fulfilment', options:{mode:'firebase',fixture:'recovery',recovery:'review',cloudModel:'flash-lite'},
  status:'SUCCESS', reason:'Protected validator and compiler receipts recorded.', started:0,
  sampled:baseline.durationMs, ended:baseline.durationMs, manifest, actors, history,
  records:records.map(record=>({...record,summary:safeDetail(record.summary)})), output, peak, turns,
  turnLimit, messages, restorations, cloudLeases, estimatedTokens, running:0, ready:true, evidence,
  sdk:{ model:sdkRows[0].model, source:'IN_CLOUD', successfulResponses:sdkRows.length },
}
writeFileSync('public/fulfilment-replay.json', JSON.stringify(replay)+'\n')
console.log('Exported '+evidence.length+' reviewed synthetic events.')

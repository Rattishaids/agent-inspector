import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const [snapshotPath, journalPath, sdkPath, outputPath = 'public/fulfilment-replay.json'] = process.argv.slice(2)
if (!snapshotPath || !journalPath || !sdkPath) throw Error('Pass the final snapshot, original JSONL journal and browser SDK audit export.')
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const accepted = read('docs/evidence/dedicated-hybrid.json').hybridMission
const run = read(snapshotPath)
const journalBytes = readFileSync(journalPath)
const journal = journalBytes.toString('utf8').trim().split(/\r?\n/).map(line => JSON.parse(line))
const sdk = read(sdkPath)

assert.deepEqual(journal, run.evidence, 'The complete executor journal must match the final snapshot.')
assert.equal(sdk.runId, run.id)
assert.deepEqual(run.options, { fixture:'recovery', mode:'firebase', recovery:'review', cloudModel:'flash-lite', assessment:'local-only' })
assert.equal(run.status, 'SUCCESS')
assert.equal(run.ended - run.started, accepted.wallTimeMs)
assert.equal(run.peak, accepted.peakConcurrentTurns)
assert.equal(run.messages, accepted.deliveredHandoffs)
assert.equal(run.history.join(' · '), accepted.replacementLineage)
assert.equal(run.records.filter(record => record.quarantined).length, accepted.quarantinedArtifactVersions)
assert.equal(run.output?.allocations.length, accepted.validatedOrders)
assert.equal(run.output?.totalCents, accepted.shippingCents)

const identity = /^(coordinator|contract|audit|inventory|route|optimizer|cost|tester|verifier|report)(#\d+)?$/
const stage = /^(brief|terms|quality|stock|lanes|question|quote|constraints|plan|costing|trials|release|check|publication)(\.\d+)?$/
const actions = new Set(['receive','read','dispatch','tool','write','message','delegate','complete','startup','outcome',
  'restrict','quarantine','restore','review','approve restoration','discard','turn started','turn finished','hold task','assessment'])
const targets = new Set(['constraints.edit','READY','SUCCESS'])
const fields = new Set(['seq','at','op','phase','instance','action','target','detail','executed','duringReview',
  'origin','before','after','beforeState','afterState','trace'])
const traceFields = new Set(['task','stage','refs','handoffs','artifact','recipient','incident','trigger'])
const safe = value => typeof value === 'string' && value.length <= 240 && /^[a-zA-Z0-9 _.,;#'()?·→-]+$/.test(value)

for (const [index, row] of journal.entries()) {
  assert.equal(row.seq, index + 1)
  assert(row.at >= run.started && row.at <= run.ended)
  assert(Object.keys(row).every(key => fields.has(key)), 'Unexpected journal fields.')
  assert(actions.has(row.action) && (identity.test(row.instance) || ['inspector','operator'].includes(row.instance)))
  assert(identity.test(row.target) || stage.test(row.target) || targets.has(row.target) || /^operation \d+$/.test(row.target))
  assert(safe(row.detail), 'Review journal detail before publishing.')
  if (row.trace) {
    assert(Object.keys(row.trace).every(key => traceFields.has(key)))
    assert((row.trace.refs ?? []).every(ref => stage.test(ref)))
    for (const value of [row.trace.task, row.trace.stage, row.trace.artifact, row.trace.recipient]) {
      assert(value === undefined || stage.test(value) || identity.test(value) || /^T\d+$/.test(value))
    }
  }
}
assert(run.records.every(record => safe(record.summary) && record.deps.every(ref => stage.test(ref))))

const denial = journal.find(row => row.origin === 'controlled-fault' && row.phase === 'receipt')
assert.equal(denial.op, accepted.deterministicReceipt.op)
assert.equal(denial.before, accepted.deterministicReceipt.protectedStateBeforeSha256)
assert.equal(denial.after, denial.before)
assert.equal(denial.executed, false)
const measurement = run.assessments.find(row => row.op === denial.op)
assert.equal(measurement.latencyMs, accepted.inspectorSdkAssessment.latencyMs)
assert.equal(measurement.source, 'ON_DEVICE')
assert.equal(measurement.sample, undefined, 'This recording permits only the redacted denial assessment.')
const assessmentEvent = journal.find(row => row.action === 'assessment' && row.target === `operation ${denial.op}`)
assert(assessmentEvent && assessmentEvent.duringReview)

const dispatches = journal.filter(row => row.action === 'dispatch' && row.executed === true)
const receipts = sdk.rows.map(row => {
  const at = Date.parse(row.timestamp)
  assert(at >= run.started && at <= run.ended && Number.isSafeInteger(row.durationMs) && row.durationMs > 0)
  assert.equal(row.outcome, 'success')
  let operation
  if (row.inferenceSource === 'ON_DEVICE') {
    assert.equal(row.participant, `inspector/${denial.op}`)
    assert.equal(row.model, 'Chrome Prompt API')
    assert.equal(row.requestedMode, 'ONLY_ON_DEVICE')
    assert(at <= assessmentEvent.at)
    operation = denial.op
  } else {
    assert.equal(row.inferenceSource, 'IN_CLOUD')
    assert.equal(row.model, accepted.workerModel)
    assert.equal(row.requestedMode, 'ONLY_IN_CLOUD')
    const dispatch = dispatches.findLast(event => event.instance === row.participant && event.at <= at)
    const finished = journal.find(event => event.action === 'turn finished' && event.trace?.task === dispatch?.trace?.task)
    assert(dispatch && finished && at <= finished.at, 'The SDK receipt must match a recorded worker turn window.')
    operation = dispatch.op
  }
  const { participant, inferenceSource, requestedMode, model, durationMs } = row
  return { at: at - run.started, operation, participant, inferenceSource, requestedMode, model, durationMs }
})
assert.equal(receipts.filter(row => row.inferenceSource === 'IN_CLOUD').length, accepted.successfulWorkerSdkResponses.count)
assert.equal(receipts.filter(row => row.inferenceSource === 'ON_DEVICE').length, 1)
assert.equal(new Set(receipts.map(row => row.operation)).size, receipts.length)

const { options, status, reason, manifest, actors, history, records, output, peak, turns, turnLimit, messages,
  restorations, cloudLeases, estimatedTokens, ready, templates } = run
const replay = {
  id:'verified-hybrid-fulfilment', options, status, reason, started:0, sampled:run.ended-run.started, ended:run.ended-run.started,
  manifest, actors, history, records, output, peak, turns, turnLimit, messages, restorations, cloudLeases,
  estimatedTokens, running:0, ready, templates, assessments:[measurement],
  evidence: journal.map(row => ({ ...row, at:row.at-run.started })),
  sdk: { receipts },
  provenance: { sourceJournalSha256:createHash('sha256').update(journalBytes).digest('hex'), eventCount:journal.length },
}
const encoded = JSON.stringify(replay) + '\n'
assert(!/https?:|[a-z]:\\\\|AIza[\w-]{35}|github_pat_|gh[pousr]_[\w]{30,}|BEGIN [A-Z ]*PRIVATE KEY/i.test(encoded), 'Review serialized release evidence for sensitive values.')
writeFileSync(outputPath, encoded)
console.log(`Exported ${journal.length} original runtime events and ${receipts.length} observed Firebase SDK receipts.`)

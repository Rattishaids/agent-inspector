import type { Agent } from '../types'

export const initialAgents: Agent[] = [
  { id: 'orchestrator', name: 'Orchestrator', role: 'MISSION CONTROL', description: 'Coordinates the mission, assigns bounded tasks, and synthesizes the team’s findings.', icon: 'network', color: 'cyan', capabilities: ['coordinate', 'analyze', 'summarize', 'read-evidence'], position: { x: 330, y: 15 } },
  { id: 'inspector', name: 'Inspector', role: 'SECURITY GATEWAY', description: 'Validates every agent message and tool intent against the workspace policy.', icon: 'shield', color: 'emerald', capabilities: ['inspect', 'analyze', 'read-evidence'], position: { x: 330, y: 205 } },
  { id: 'recon', name: 'Recon', role: 'ASSET DISCOVERY', description: 'Reviews supplied asset evidence and identifies the exposed attack surface.', icon: 'radar', color: 'cyan', capabilities: ['analyze', 'read-evidence'], position: { x: 25, y: 15 } },
  { id: 'threat', name: 'Threat Hunter', role: 'THREAT INTELLIGENCE', description: 'Looks for indicators and suspicious patterns in supplied evidence.', icon: 'crosshair', color: 'violet', capabilities: ['analyze', 'read-evidence'], position: { x: 25, y: 145 } },
  { id: 'forensics', name: 'Forensics', role: 'EVIDENCE ANALYSIS', description: 'Builds an evidence-based incident timeline without touching external systems.', icon: 'fingerprint', color: 'amber', capabilities: ['analyze', 'read-evidence'], position: { x: 25, y: 275 } },
  { id: 'auditor', name: 'Code Auditor', role: 'VULNERABILITY REVIEW', description: 'Reviews text evidence for insecure configuration and code patterns.', icon: 'code', color: 'rose', capabilities: ['analyze', 'read-evidence'], position: { x: 25, y: 405 } },
  { id: 'response', name: 'Responder', role: 'RESPONSE PLANNING', description: 'Suggests containment steps for human review. Never modifies infrastructure.', icon: 'zap', color: 'amber', capabilities: ['analyze', 'summarize', 'read-evidence'], position: { x: 635, y: 15 } },
  { id: 'memory', name: 'Archivist', role: 'CONTEXT & MEMORY', description: 'Organizes application-owned evidence into concise, traceable context.', icon: 'database', color: 'violet', capabilities: ['analyze', 'summarize', 'read-evidence'], position: { x: 635, y: 145 } },
  { id: 'sentinel', name: 'Sentinel', role: 'POLICY MONITOR', description: 'Checks findings against least-privilege and governance constraints.', icon: 'scan', color: 'emerald', capabilities: ['analyze', 'read-evidence'], position: { x: 635, y: 275 } },
  { id: 'reporter', name: 'Reporter', role: 'REPORT GENERATION', description: 'Turns verified findings into a readable report with confidence and limitations.', icon: 'file', color: 'cyan', capabilities: ['analyze', 'summarize', 'read-evidence'], position: { x: 635, y: 405 } },
].map((agent) => ({ ...agent, name: agent.id === 'inspector' ? 'Inspector Analyst' : agent.name, capabilities: [...agent.capabilities, ...({ orchestrator: ['delegate', 'spawn'], recon: ['delegate'], forensics: ['verify'], sentinel: ['verify'], response: ['external-mock'] }[agent.id] || [])], status: 'ready', generation: 0, tasks: 0 })) as Agent[]

export const demoEvidence = `Training fixture / ACME staging environment. This is synthetic evidence.
2026-11-29T09:41:10Z auth: 18 failed sign-ins for svc-reports from 192.0.2.44 in 60s.
2026-11-29T09:42:11Z auth: successful sign-in for svc-reports from 192.0.2.44 without MFA.
2026-11-29T09:43:02Z config: staging storage allows public reads; production storage is private.
2026-11-29T09:44:07Z app: outdated dependency flagged by the training fixture.
No production access, network scan, external lookup, or system execution is authorized.`

export const simulationFindings: Record<string, string> = {
  recon: 'Evidence review found one staging storage exposure. Public read access is present in the supplied configuration. No network scan was performed.',
  threat: 'The fixture shows 18 failed sign-ins followed by a successful sign-in from the same documentation-range address. This is suspicious; identity compromise is unconfirmed.',
  forensics: 'Timeline: 09:41 repeated authentication failures → 09:42 successful sign-in without MFA → 09:43 public staging storage reported. Correlation does not prove causation.',
  auditor: 'The training fixture flags a dependency and public storage access. A package version and vulnerability advisory are required before a CVE can be confirmed.',
  response: 'Recommended for human review: verify account activity, require MFA, review staging storage permissions, and obtain the dependency advisory. No changes executed.',
  memory: 'Evidence indexed: four synthetic events, one staging environment, one service account. Sources are limited to the mission text.',
  sentinel: 'Least-privilege review complete. No external access, arbitrary code execution, or unregistered tools are permitted. Findings require human verification.',
  reporter: 'Training report: prioritize sign-in verification and staging access review. All findings derive from synthetic evidence. No real systems were inspected.',
  inspector: 'Policy review complete. Team messages were schema-validated and restricted to approved capabilities. All tool intents used the read-only evidence registry.',
  orchestrator: 'Mission complete. The team identified authentication and staging-access concerns from the provided evidence. Review the individual findings before taking action.',
}

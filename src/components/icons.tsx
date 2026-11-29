import { Activity, Bot, Code2, Crosshair, Database, FileText, Fingerprint, Network, Radar, ScanLine, ShieldCheck, Sparkles, Zap } from 'lucide-react'

const icons = { network: Network, shield: ShieldCheck, radar: Radar, crosshair: Crosshair, fingerprint: Fingerprint, code: Code2, zap: Zap, database: Database, scan: ScanLine, file: FileText, sparkles: Sparkles, bot: Bot, activity: Activity }

export function AgentIcon({ name, size = 20 }: { name: string; size?: number }) {
  const Icon = icons[name as keyof typeof icons] || Bot
  return <Icon size={size} strokeWidth={1.7} />
}

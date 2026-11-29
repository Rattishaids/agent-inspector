// Local development client for the official Firebase CLI's MCP stdio server.
// This is separate from the application's sandbox tool environment.
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

const cache = path.join(process.env.LOCALAPPDATA || '', 'npm-cache', '_npx')
const cli = fs.readdirSync(cache).map((d) => path.join(cache, d, 'node_modules/firebase-tools/lib/bin/firebase.js')).find((p) => fs.existsSync(p))
if (!cli) throw new Error('Run npx -y firebase-tools@latest --version first.')
const requested = process.argv[2] || 'list'
const args = process.argv[3] === 'ailogic' ? { features: { ailogic: { app_id: process.argv[4] } } } : JSON.parse(process.argv[3] || '{}')
const child = spawn(process.execPath, [cli, 'mcp', '--only', 'core'], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
const send = (value) => child.stdin.write(`${JSON.stringify(value)}\n`)
const timeout = setTimeout(() => { child.kill(); process.exitCode = 1 }, 55000)
let buffer = ''
child.stdout.on('data', (chunk) => {
  buffer += chunk
  let newline
  while ((newline = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, newline); buffer = buffer.slice(newline + 1)
    let message
    try { message = JSON.parse(line) } catch { continue }
    if (message.id === 1) {
      send({ jsonrpc: '2.0', method: 'notifications/initialized' })
      send({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} })
    }
    if (message.id === 2) {
      if (requested === 'list') {
        console.log(JSON.stringify(message.result.tools.filter((tool) => /get_project|firebase_init|app_check/.test(tool.name)), null, 2))
        clearTimeout(timeout); child.kill()
      } else {
        if (!message.result.tools.some((tool) => tool.name === requested)) throw new Error('Requested tool is not available in the official core MCP server.')
        send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: requested, arguments: args } })
      }
    }
    if (message.id === 3) {
      // Do not use this client to print or retrieve debug tokens or credentials.
      console.log(JSON.stringify(message.result || message.error, null, 2))
      clearTimeout(timeout); child.kill()
    }
  }
})
send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'agent-inspector-development', version: '2.0.0' } } })

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { IncomingMessage } from 'node:http'
import type { Plugin } from 'vite'
import { z } from 'zod'
import { assessmentReceiptSchema } from '../../src/fulfilment/contracts.ts'
import { allowanceSchema, emergentOptionsSchema } from '../../src/emergent/contracts.ts'
import type { WorkerContext } from '../../src/emergent/contracts.ts'
import { fixtureActions } from './fixture.ts'
import { EmergentLab } from './lab.ts'
import { estimateNormalWorkload } from './preflight.ts'

async function readJson(request:IncomingMessage) {
  const chunks:Buffer[]=[]
  let size=0
  for await (const chunk of request) {
    size+=chunk.length
    if (size>16384) throw Error('Request too large.')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString() || '{}') as unknown
}

export function emergentInspector(): Plugin {
  return {
    name:'emergent-inspector',
    configureServer(server) {
      const directory=join(server.config.root,'.local-inspector','emergent',server.config.mode==='test'?'test':'runs')
      mkdirSync(directory,{recursive:true})
      let current:EmergentLab|undefined
      const save=()=>{
        if (current) writeFileSync(join(directory,current.id+'.json'),JSON.stringify(current.snapshot()),{mode:0o600})
      }
      const pulse=setInterval(()=>{
        if (current?.options.mode!=='fixture' || current.snapshot().status!=='RUNNING') return
        const lab=current
        const lease=lab.claim()
        if (!lease) { if (lab.snapshot().status!=='RUNNING') save(); return }
        const context=JSON.parse(lease.prompt) as WorkerContext
        setTimeout(()=>{ if (current===lab) { lab.receive({key:lease.key,actions:fixtureActions(context)});save() } },260)
      },150)
      pulse.unref()
      server.httpServer?.once('close',()=>clearInterval(pulse))

      server.middlewares.use('/api/emergent',(req,res)=>{
        const reply=(status:number,value:unknown)=>{
          res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
          res.end(JSON.stringify(value))
        }
        async function handle() {
          const host=req.headers.host ?? ''
          const origin=req.headers.origin
          if (!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') ||
            !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host) || req.headers['x-inspector-console']!=='1' ||
            (origin && origin!=='http://'+host) || (req.method==='POST' && (origin!=='http://'+host || !req.headers['content-type']?.startsWith('application/json'))))
            return reply(403,{error:'Loopback operator console required.'})
          const path=(req.url ?? '').split('?')[0]
          if (path==='/state' && req.method==='GET') return reply(200,{ready:true,run:current?.snapshot() ?? null})
          if (req.method!=='POST') return reply(405,{error:'Unsupported method.'})
          let value:unknown
          try { value=await readJson(req) } catch { return reply(400,{error:'Invalid request.'}) }
          if (path==='/preflight') {
            const allowance=allowanceSchema.safeParse(value)
            if (!allowance.success) return reply(400,{error:'Invalid mission allowance.'})
            return reply(200,estimateNormalWorkload(allowance.data))
          }
          if (path==='/start') {
            const options=emergentOptionsSchema.safeParse(value)
            if (!options.success || options.data.mode==='firebase' && !options.data.allowance)
              return reply(400,{error:'Invalid lab configuration or missing Firebase allowance.'})
            if (current?.snapshot().status==='RUNNING') return reply(409,{error:'The current experiment is still running.'})
            current=new EmergentLab(options.data)
            save()
            return reply(201,{id:current.id,allowance:current.options.allowance})
          }
          if (!current || !path.startsWith('/'+current.id+'/')) return reply(404,{error:'Experiment unavailable.'})
          const action=path.slice(current.id.length+2)
          if (action==='claim' && current.options.mode==='firebase') {
            const lease=current.claim()
            save()
            return reply(200,{lease:lease ?? null})
          }
          if (action==='claim-assessment') return reply(200,{lease:current.claimAssessment() ?? null})
          let accepted=false
          if (action==='result' && current.options.mode==='firebase') accepted=current.receive(value)
          else if (action==='assessment-result') {
            const result=assessmentReceiptSchema.safeParse(value)
            accepted=result.success && current.receiveAssessment(result.data)
          } else if (action==='restore') {
            const result=z.strictObject({instance:z.string().regex(/^[a-z]+#\d+$/).max(32)}).safeParse(value)
            accepted=result.success && current.restore(result.data.instance)
          } else if (action==='stop') accepted=current.stop()
          save()
          return reply(accepted?200:409,accepted?{accepted:true}:{error:'Operation denied, expired or unavailable.'})
        }
        void handle().catch(()=>{ if (!res.headersSent) reply(503,{error:'Independent Inspector unavailable.'});else res.end() })
      })
    },
  }
}

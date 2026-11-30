import { memo, useId } from 'react'
import type { ReactNode } from 'react'

// Axonometric identity illustrations. Geometry is static and carries no telemetry.
type Point = [number, number]
const project = (x: number, y: number, z = 0): Point => [72 + (x - y) * .91, 65 + (x + y) * .43 - z]
const point = (x: number, y: number, z = 0) => project(x, y, z).join(',')
const rect = (x: number, y: number, w: number, d: number): Point[] => [[x,y],[x+w,y],[x+w,y+d],[x,y+d]]
const octagon = (r: number, cut: number): Point[] => [
  [-r+cut,-r], [r-cut,-r], [r,-r+cut], [r,r-cut],
  [r-cut,r], [-r+cut,r], [-r,r-cut], [-r,-r+cut],
]
function Plate({ outline, z = 0, height = 4, tone = 'die' }: {
  outline: Point[]; z?: number; height?: number; tone?: 'board' | 'die' | 'light'
}) {
  const top = outline.map(([x,y]) => point(x,y,z+height)).join(' ')
  return <g className={'pc-plate pc-' + tone}>
    {outline.map(([x,y],i) => {
      const [a,b] = outline[(i+1)%outline.length]
      if (a-x > b-y) return null
      return <polygon key={i} className={b>y?'pc-east':'pc-west'}
        points={[point(x,y,z),point(a,b,z),point(a,b,z+height),point(x,y,z+height)].join(' ')}/>
    })}
    <polygon className="pc-cap" points={top}/>
  </g>
}
function Surface({ z, children }: { z:number; children:ReactNode }) {
  return <g transform={`matrix(.91 .43 -.91 .43 72 ${65-z})`}>{children}</g>
}
function Block({x,y,w,d=w,z=6,h=6}:{x:number;y:number;w:number;d?:number;z?:number;h?:number}) {
  return <Plate outline={rect(x,y,w,d)} z={z} height={h}/>
}
function Traces() {
  return <g stroke="currentColor" fill="none" strokeWidth="1.2" opacity=".65">
    {[0,90,180,270].map(angle=><g key={angle} transform={`rotate(${angle})`}>
      <path d="M-22 -24v-4h-4v-6m10 10v-8m7 8v-7l-3-3m12 10v-9m8 9v-4l4-4m5 8v-8m6 8v-4l4-4"/>
      <path strokeWidth="2.5" d="M-18 -35h4m13 0h3m13 0h4"/>
    </g>)}
  </g>
}
const aliases: Record<string,string> = {
  orchestrator:'coordinator', terms:'contract', order:'audit', memory:'audit', north:'inventory', south:'inventory',
  plan:'optimizer', test:'tester', verify:'verifier', reporter:'report', recon:'route', threat:'optimizer',
  forensics:'verifier', auditor:'contract', response:'tester', sentinel:'cost', inspector:'analysis',
}
function Architecture({kind, identity}:{kind:string; identity:string}) {
  switch (kind) {
    case 'coordinator':
      return <><Surface z={7}><path className="pc-mark" d="M-18-17L0 0 17-17M0 0l19 16M0 0l-16 16"/></Surface>
        {[[-21,-21],[14,-21],[-21,14],[14,14]].map(([x,y])=><Block key={x+':'+y} x={x} y={y} w={8} h={6}/>)}
        <Plate outline={octagon(11,4)} z={7} height={17}/><Surface z={24}><path className="pc-mark" d="M-5-5H5V5H-5Z"/></Surface></>
    case 'contract':
      return <><Block x={-22} y={-17} w={40} d={34} h={5}/><Block x={-19} y={-21} w={34} d={35} z={12} h={7}/>
        <Surface z={19}><path className="pc-mark" d="M-13-13H8m-21 7H3m-16 7H2m-15 7H7"/><path d="M12-20V12" stroke="currentColor" strokeWidth="4"/></Surface>
        <Block x={17} y={-16} w={5} d={30} h={10}/></>
    case 'audit':
      return <>{[6,14,22].map(z=><Plate key={z} outline={octagon(18,9)} z={z} height={5}/>)}
        <Surface z={28}><path className="pc-mark" d="M-13-5h24m-22 6H3m-5 6H9"/></Surface>
        <path d="M44 46v-7l15-7m26 23 15-7v-7" fill="none" stroke="currentColor" strokeWidth="2.3"/></>
    case 'inventory':
      return <>{[[-19,-19],[2,-19],[-19,2],[2,2]].map(([x,y],i)=><Block key={i} x={x} y={y} w={17} h={identity==='south' ? 8+i*3 : 19-i*3}/>)}
        <Block x={-16} y={-16} w={11} z={identity==='south'?14:25} h={4}/></>
    case 'route':
      return <><Surface z={8}><path className="pc-mark" d="M-21 17h10l7-7V-7h13l7-7M-21 9h6l4-4v-19h15"/><path d="M-20 22h12l10-10" stroke="currentColor" fill="none"/></Surface>
        <Plate outline={[[-1,-20],[22,-23],[18,0],[12,-10]]} z={12} height={9}/><Block x={-23} y={13} w={7}/></>
    case 'optimizer':
      return <><Surface z={8}><path className="pc-mark" d="M-20-16H20V16H-20ZM-20-16 20 16m-40 0 40-32"/></Surface>
        {[[0,0,31],[-17,-14,10],[17,-14,10],[17,14,10],[-17,14,10]].slice(1).map(([x,y,z])=><g key={x+':'+y}>
          <Block x={x-3} y={y-3} w={7} h={4}/><path d={`M${point(x,y,z)} L${point(0,0,31)}`} stroke="currentColor" strokeWidth="1.7"/></g>)}
        <Plate outline={octagon(5,2)} z={29} height={5}/></>
    case 'cost':
      return <>{[7,15,24].map((h,i)=><Block key={i} x={-22+15*i} y={-12} w={9} d={22} h={h}/>)}
        <Surface z={7}><path className="pc-mark" d="M-23 16v4h45"/></Surface></>
    case 'tester':
      return <><Plate outline={[[-23,-15],[-3,-15],[-14,5]]} z={7} height={16}/>
        <Plate outline={[[2,-10],[23,-10],[13,10]]} z={7} height={11}/>
        <Surface z={8}><path className="pc-mark" d="M-22 15h9l4-7 6 15 6-12 4 5h15"/></Surface></>
    case 'verifier':
      return <><Plate outline={octagon(20,8)} z={6} height={10}/>
        <Surface z={17}><g fill="none" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round">
          <path d="M-14 7v-10a14 14 0 0 1 28 0v5m-24 10V-3a10 10 0 0 1 20 0v7q0 6-4 10"/>
          <path d="M-6 12V-3a6 6 0 0 1 12 0v7q0 4-3 7M-2 10V-3a2 2 0 0 1 4 0v7"/>
        </g></Surface></>
    case 'report':
      return <>{[0,1,2].map(i=><Block key={i} x={-18+i*2} y={-11-i*5} w={32} d={32} z={6+i*5} h={3}/>)}
        <Surface z={19}><path className="pc-mark" d="M-9-15H11m-20 6H8m-17 7h19"/><path d="M12-18v8h6" fill="none" stroke="currentColor"/></Surface></>
    default:
      return <><Plate outline={octagon(17,6)} z={6} height={12}/><Surface z={19}>
        <path className="pc-mark" d={kind==='analysis'?'M-12 0 0-8 12 0 0 8ZM-3 0h6':'M-9-9H9V9H-9ZM-4-4H4V4H-4Z'}/></Surface></>
  }
}

export const ProcessorCore = memo(function ProcessorCore({identity}:{identity:string}) {
  const kind=aliases[identity] ?? identity
  return <svg aria-hidden="true" className="neural-glyph processor-core" viewBox="0 0 144 100" data-core={kind}>
    <Plate outline={octagon(33,7)} z={-4} height={5} tone="board"/>
    <Surface z={1}><Traces/></Surface>
    <Plate outline={octagon(25,5)} z={2} height={4}/>
    <g className="pc-architecture"><Architecture kind={kind} identity={identity}/></g>
  </svg>
})

export function InspectorShield({className=''}:{className?:string}) {
  const id=useId()
  return <svg width="100" height="98" viewBox="0 0 100 98" fill="none" className={'inspector-shield '+className} aria-hidden="true">
    <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox">
      <stop stopColor="#c8fff9"/><stop offset=".45" stopColor="#72f4df"/><stop offset="1" stopColor="#218a99"/>
    </linearGradient></defs>
    <path d="M12 31V17l12-4m52 0 12 4v14M15 65l5 9 9 6m42 0 9-6 5-9" stroke="currentColor" opacity=".65"/>
    <path d="M50 5 81 17v28c0 17-10 32-31 45-21-13-31-28-31-45V17Z" fill="#061820" stroke="currentColor" strokeWidth="2.3"/>
    <path d="M50 11 76 21v24c0 14-8 27-26 39-18-12-26-25-26-39V21Z" fill={`url(#${id})`}/>
    <path d="M50 20 68 27v17c0 11-5 22-18 31-13-9-18-20-18-31V27Z" fill="#0b2632"/>
    <path d="m38 45 9 9 17-20" stroke={`url(#${id})`} strokeWidth="5" strokeLinejoin="bevel"/>
    <path d="M50 11v9m0 55v9" stroke="#e4fffb" strokeWidth="1.5"/>
  </svg>
}

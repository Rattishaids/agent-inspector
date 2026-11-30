import { Grid2X2, Orbit } from 'lucide-react'

export type NetworkLayout = 'structured' | 'radial'

export function LayoutPicker({value,change}:{value:NetworkLayout;change:(layout:NetworkLayout)=>void}) {
  return <div className="layout-picker" role="group" aria-label="Network layout">
    <button type="button" aria-pressed={value==='structured'} onClick={()=>change('structured')}><Grid2X2 size={13}/>Structured</button>
    <button type="button" aria-pressed={value==='radial'} onClick={()=>change('radial')}><Orbit size={13}/>Radial</button>
  </div>
}

import { InspectorShield } from './ProcessorCore'

// Exploded assembly diagram for the public introduction. The three planes describe
// the enforcement architecture; they are not run-specific activity indicators.
export function ControlPlanePlate() {
  const face = 'M-65-47H48L65-30V46H-48L-65 29Z'
  return <svg className="control-plane-plate" viewBox="0 0 540 255" role="img"
    aria-label="Inspector architecture diagram with protected policy, a decision permit and an execution receipt">
    <defs>
      <linearGradient id="plate-face" x2="1" y2=".8" gradientUnits="objectBoundingBox">
        <stop stopColor="#315769"/><stop offset=".48" stopColor="#152f42"/><stop offset="1" stopColor="#33435f"/>
      </linearGradient>
      <pattern id="plate-etch" width="7" height="7" patternUnits="userSpaceOnUse">
        <path d="M0 2H7" stroke="#87abb3" strokeWidth=".45" opacity=".55"/>
      </pattern>
    </defs>
    <g fill="none" stroke="#6b9bb0" opacity=".35" strokeWidth=".8">
      <path d="m69 177 83 40 166-78m-194 66-24 11-56-27m269-11 37 18 60-28m-69-81 31-15 60 28"/>
      <path d="M105 114v63m148-128v160m73-115v74" strokeDasharray="3 5"/>
    </g>
    {[0,1,2].map(layer=><g key={layer} transform={`matrix(1.09 .51 -1.04 .54 224 ${170-layer*42})`}>
      <path d={face} transform="translate(5 5)" fill="#020a10" stroke="#4c6c80" strokeWidth="2"/>
      <path d={face} fill="url(#plate-face)" stroke={layer===2?'#a7f6e4':'#94b9cc'} strokeWidth="1.4"/>
      <path d={face} fill="url(#plate-etch)"/>
      {[-45,-36,-27,-18,-9,0,9,18,27,36].map((x,i)=><g key={x} stroke={layer===1?'#b4aafa':'#83eeda'}>
        <path d={`M${x} 39v9m${i<8?0:3} -93v8`} strokeWidth="2.7"/>
        <path d={`M${x} 36v-6l${i%2?4:-4} -5v-4`} strokeWidth=".8" fill="none"/>
      </g>)}
      {[-23,-13,-3,7,17,27].map(y=><path key={y} d={`M-66 ${y}h8m112 0h13`} stroke="#a8b4c4" strokeWidth="2.8"/>)}
      <rect x="-33" y="-23" width="66" height="46" rx="3" fill="#102535" stroke="#6891a4" />
      {layer===2?<><path d="M-28-18H28V18H-28Z" fill="#214551" stroke="#a4eade"/>
        <g transform="translate(-20 -21) scale(.4)"><InspectorShield/></g></>:
        <path d="M-21-12H21V12H-21ZM-14-6H14v12h-28Z" fill="none" stroke={layer?'#bca5ff':'#7ce4d9'}/>}
    </g>)}
    <g fill="none" stroke="#82b2c2" strokeWidth=".9">
      <path d="M292 71h34l17-16h38"/><path d="M304 122h40l13-10h24"/><path d="M294 180h35l17 15h35"/>
    </g>
    <g fill="#b9f1ef">{[[292,71],[304,122],[294,180]].map(([x,y])=><rect key={y} x={x-2} y={y-2} width="4" height="4"/>)}</g>
    <g fill="#c1d8e5" fontFamily="ui-monospace,Consolas,monospace" fontSize="11" letterSpacing=".3">
      <text x="386" y="59">Protected policy</text><text x="386" y="116">Decision permit</text><text x="386" y="199">Execution receipt</text>
    </g>
  </svg>
}

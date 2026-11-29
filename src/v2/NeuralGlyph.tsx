import { memo, useMemo } from 'react'

// Stable decorative identity geometry. These points do not represent model activations.
export const NeuralGlyph = memo(function NeuralGlyph({ identity }: { identity: string }) {
  const geometry = useMemo(() => {
    const seed = [...identity].reduce((sum, c) => sum + c.charCodeAt(0), 0)
    const points: Array<{ x: number; y: number; z: number }> = []
    const columns = 12, rows = 8
    for (let row = 0; row <= rows; row++) for (let col = 0; col < columns; col++) {
      const phi = Math.PI * row / rows, theta = Math.PI * 2 * col / columns + seed * .007
      const bump = 1 + Math.sin(theta * 3 + phi * 2 + seed) * .08
      const x = Math.cos(theta) * Math.sin(phi) * 37 * bump, y = Math.cos(phi) * 45, z = Math.sin(theta) * Math.sin(phi) * 28
      points.push({ x: 64 + x + y * .19 + z * .18, y: 53 + y - x * .11 + z * .13, z })
    }
    const lines: Array<{ path: string; front: boolean }> = []
    points.forEach((p, index) => {
      const row = Math.floor(index / columns), next = row * columns + (index + 1) % columns
      const destinations = [next, ...(row < rows ? [index + columns, row * columns + columns + (index + 1) % columns] : [])]
      for (const to of destinations) { const q = points[to]; lines.push({ path: `M${p.x.toFixed(1)},${p.y.toFixed(1)}L${q.x.toFixed(1)},${q.y.toFixed(1)}`, front: p.z + q.z > 0 }) }
    })
    return { points: points.filter((_, i) => i % 3 === 0), lines }
  }, [identity])
  return <svg className="neural-glyph" viewBox="0 0 128 108" fill="none" aria-hidden="true">
    <ellipse className="neural-aura" cx="64" cy="55" rx="40" ry="46" fill="currentColor" />
    <ellipse cx="64" cy="99" rx="33" ry="3" fill="currentColor" opacity=".08" />
    {geometry.lines.map((line, i) => <path key={i} d={line.path} stroke="currentColor" strokeWidth={line.front ? '.7' : '.45'} opacity={line.front ? '.65' : '.18'} />)}
    {geometry.points.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={p.z > 0 ? 1.05 : .65} fill="currentColor" opacity={p.z > 0 ? .9 : .3} />)}
    <ellipse className="neural-orbit" cx="64" cy="54" rx="53" ry="47" stroke="currentColor" strokeWidth=".5" strokeDasharray="2 9" opacity=".3" />
  </svg>
})

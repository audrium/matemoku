import { useId } from 'react'
import type { GeoItem, Visual } from '../game/types'

const LETTERS = 'ABCDEFGH'

export function GeoView({ v }: { v: Extract<Visual, { kind: 'geo' }> }) {
  const id = useId()
  return (
    <svg className="geo" viewBox={`0 0 ${v.w} ${v.h}`} width={Math.max(220, v.w * 1.25)} role="img" aria-hidden>
      <defs>
        <marker id={`${id}a`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 Z" className="geo-arrow" />
        </marker>
      </defs>
      {v.items.map((it, i) => (
        <Item key={i} it={it} arrow={`url(#${id}a)`} />
      ))}
    </svg>
  )
}

function Item({ it, arrow }: { it: GeoItem; arrow: string }) {
  switch (it.t) {
    case 'path':
      return (
        <path
          d={it.d}
          className={`geo-path${it.fill ? ` f-${it.fill}` : ''}${it.dash ? ' dash' : ''}${it.thin ? ' thin' : ''}`}
          markerEnd={it.arrow ? arrow : undefined}
          markerStart={it.arrow === 'both' ? arrow : undefined}
        />
      )
    case 'dot':
      return <circle cx={it.x} cy={it.y} r="4.5" className="geo-dot" />
    case 'text':
      return (
        <text x={it.x} y={it.y} className="geo-text" style={it.size ? { fontSize: it.size } : undefined}>
          {it.s}
        </text>
      )
    case 'grid':
      return <Grid it={it} />
  }
}

function Grid({ it }: { it: Extract<GeoItem, { t: 'grid' }> }) {
  const { x, y, cols, rows, cell } = it
  const fill = new Set(it.fill ?? [])
  return (
    <g>
      {Array.from({ length: cols * rows }, (_, i) => (
        <rect key={i} x={x + (i % cols) * cell} y={y + Math.floor(i / cols) * cell} width={cell} height={cell} className={fill.has(i) ? 'geo-cell on' : 'geo-cell'} />
      ))}
      {it.axes === 'cells' &&
        Array.from({ length: Math.max(cols, rows) }, (_, i) => (
          <g key={i}>
            {i < cols && (
              <text x={x + i * cell + cell / 2} y={y + rows * cell + 16} className="geo-axis">
                {LETTERS[i]}
              </text>
            )}
            {i < rows && (
              <text x={x - 10} y={y + (rows - 1 - i) * cell + cell / 2 + 5} className="geo-axis">
                {i + 1}
              </text>
            )}
          </g>
        ))}
      {it.axes === 'points' && (
        <>
          {Array.from({ length: cols + 1 }, (_, i) => (
            <text key={`x${i}`} x={x + i * cell} y={y + rows * cell + 16} className="geo-axis">
              {i}
            </text>
          ))}
          {Array.from({ length: rows }, (_, i) => (
            <text key={`y${i}`} x={x - 10} y={y + (rows - 1 - i) * cell + 5} className="geo-axis">
              {i + 1}
            </text>
          ))}
          <line x1={x} y1={y + rows * cell} x2={x + cols * cell} y2={y + rows * cell} className="geo-axis-line" />
          <line x1={x} y1={y} x2={x} y2={y + rows * cell} className="geo-axis-line" />
        </>
      )}
    </g>
  )
}

import type { Visual } from '../game/types'
import { ChartView } from './ChartView'
import { GeoView } from './GeoView'
import { Balance, Clock, Ruler, Thermo } from './Instruments'

export function VisualView({ v }: { v: Visual }) {
  switch (v.kind) {
    case 'objects':
      return <Objects v={v} />
    case 'blocks':
      return <Blocks v={v} />
    case 'fraction':
      return <Fraction v={v} />
    case 'coins':
      return <Coins values={v.values} />
    case 'clock':
      return <Clock v={v} />
    case 'ruler':
      return <Ruler v={v} />
    case 'balance':
      return <Balance v={v} />
    case 'thermo':
      return <Thermo v={v} />
    case 'chart':
      return <ChartView v={v} />
    case 'geo':
      return <GeoView v={v} />
  }
}

function Objects({ v }: { v: Extract<Visual, { kind: 'objects' }> }) {
  const group = v.group && v.group < v.count ? v.group : v.count
  const groups: number[][] = []
  for (let i = 0; i < v.count; i += group) groups.push(Array.from({ length: Math.min(group, v.count - i) }, (_, j) => i + j))
  const crossedFrom = v.count - (v.crossed ?? 0)
  return (
    <div className="objects" aria-hidden>
      {groups.map((g, gi) => (
        <div className="obj-group" key={gi}>
          {g.map((i) => (
            <span key={i} className={`obj${i >= crossedFrom ? ' crossed' : ''}`} style={{ animationDelay: `${i * 30}ms` }}>
              <span className="obj-e">{v.items?.[i] ?? v.emoji}</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}

const C = 10 // base-ten cell size

function Blocks({ v }: { v: Extract<Visual, { kind: 'blocks' }> }) {
  const cells = (cols: number, rows: number, cls: string) => (
    <svg className={`blk-svg ${cls}`} viewBox={`-1 -1 ${cols * C + 2} ${rows * C + 2}`} width={cols * C + 2} height={rows * C + 2}>
      {Array.from({ length: cols * rows }, (_, i) => (
        <rect key={i} x={(i % cols) * C} y={Math.floor(i / cols) * C} width={C} height={C} className="blk" />
      ))}
    </svg>
  )
  return (
    <div className="blocks" aria-hidden>
      {v.hundreds > 0 && <div className="blk-group">{Array.from({ length: v.hundreds }, (_, i) => <span key={i}>{cells(10, 10, 'blk-h')}</span>)}</div>}
      {v.tens > 0 && <div className="blk-group">{Array.from({ length: v.tens }, (_, i) => <span key={i}>{cells(1, 10, 'blk-t')}</span>)}</div>}
      {v.ones > 0 && (
        <div className="blk-group ones">
          {Array.from({ length: v.ones }, (_, i) => (
            <span key={i}>{cells(1, 1, 'blk-o')}</span>
          ))}
        </div>
      )}
    </div>
  )
}

function Fraction({ v }: { v: Extract<Visual, { kind: 'fraction' }> }) {
  const shapes = [...Array.from({ length: v.wholes ?? 0 }, () => v.den), v.num]
  return (
    <div className="fractions" aria-hidden>
      {shapes.map((filled, i) => (v.shape === 'bar' ? <Bar key={i} den={v.den} filled={filled} /> : <Pie key={i} den={v.den} filled={filled} />))}
    </div>
  )
}

function Pie({ den, filled }: { den: number; filled: number }) {
  const r = 46
  const slices = Array.from({ length: den }, (_, i) => {
    const a0 = (i / den) * 2 * Math.PI - Math.PI / 2
    const a1 = ((i + 1) / den) * 2 * Math.PI - Math.PI / 2
    const large = a1 - a0 > Math.PI ? 1 : 0
    const d = den === 1 ? `M 50 4 A ${r} ${r} 0 1 1 49.99 4 Z` : `M 50 50 L ${50 + r * Math.cos(a0)} ${50 + r * Math.sin(a0)} A ${r} ${r} 0 ${large} 1 ${50 + r * Math.cos(a1)} ${50 + r * Math.sin(a1)} Z`
    return <path key={i} d={d} className={i < filled ? 'part on' : 'part'} />
  })
  return (
    <svg className="pie" viewBox="0 0 100 100">
      {slices}
    </svg>
  )
}

function Bar({ den, filled }: { den: number; filled: number }) {
  const w = 220 / den
  return (
    <svg className="bar" viewBox="-2 -2 224 54">
      {Array.from({ length: den }, (_, i) => (
        <rect key={i} x={i * w} y={0} width={w} height={50} className={i < filled ? 'part on' : 'part'} />
      ))}
    </svg>
  )
}

const NOTE_COLORS: Record<number, string> = { 500: '#9aa3ad', 1000: '#e0645c', 2000: '#5b8fd6', 5000: '#f0a14a' }

function Coins({ values }: { values: number[] }) {
  return (
    <div className="coins" aria-hidden>
      {values.map((v, i) =>
        v >= 500 ? (
          <svg key={i} className="note" viewBox="0 0 120 64">
            <rect x="1" y="1" width="118" height="62" rx="6" fill={NOTE_COLORS[v] ?? '#9aa3ad'} stroke="#3a2216" strokeWidth="2" />
            <rect x="10" y="10" width="100" height="44" rx="4" fill="none" stroke="#fff8" strokeWidth="2" />
            <text x="60" y="42" textAnchor="middle" className="coin-text">{v / 100} €</text>
          </svg>
        ) : (
          <svg key={i} className={`coin c${v}`} viewBox="0 0 64 64" style={{ width: v >= 100 ? 76 : v >= 10 ? 64 : 52 }}>
            <circle cx="32" cy="32" r="30" className="coin-outer" />
            <circle cx="32" cy="32" r="22" className="coin-inner" />
            <text x="32" y="38" textAnchor="middle" className="coin-text">
              {v >= 100 ? `${v / 100}€` : v}
            </text>
            {v < 100 && (
              <text x="32" y="51" textAnchor="middle" className="coin-sub">
                ct
              </text>
            )}
          </svg>
        ),
      )}
    </div>
  )
}

import type { Visual, Weight } from '../game/types'

type V<K extends Visual['kind']> = Extract<Visual, { kind: K }>

export function Clock({ v }: { v: V<'clock'> }) {
  const hand = (deg: number, len: number) => {
    const a = ((deg - 90) * Math.PI) / 180
    return { x2: 100 + len * Math.cos(a), y2: 100 + len * Math.sin(a) }
  }
  const hourDeg = ((v.h % 12) + v.m / 60) * 30
  return (
    <svg className="clock" viewBox="0 0 200 200" role="img" aria-hidden>
      <circle cx="100" cy="100" r="94" className="clock-rim" />
      <circle cx="100" cy="100" r="86" className="clock-face" />
      {Array.from({ length: 60 }, (_, i) => {
        const a = (i * 6 * Math.PI) / 180
        const r0 = i % 5 === 0 ? 74 : 79
        return <line key={i} x1={100 + r0 * Math.sin(a)} y1={100 - r0 * Math.cos(a)} x2={100 + 84 * Math.sin(a)} y2={100 - 84 * Math.cos(a)} className={i % 5 === 0 ? 'clock-tick big' : 'clock-tick'} />
      })}
      {Array.from({ length: 12 }, (_, i) => {
        const a = ((i + 1) * 30 * Math.PI) / 180
        return (
          <text key={i} x={100 + 60 * Math.sin(a)} y={100 - 60 * Math.cos(a) + 7} className="clock-num">
            {i + 1}
          </text>
        )
      })}
      <line x1="100" y1="100" {...hand(hourDeg, 44)} className="clock-hour" />
      <line x1="100" y1="100" {...hand(v.m * 6, 70)} className="clock-min" />
      <circle cx="100" cy="100" r="6" className="clock-pin" />
    </svg>
  )
}

const CM = 26 // pixels per centimetre

export function Ruler({ v }: { v: V<'ruler'> }) {
  const x = (mm: number) => 15 + (mm / 10) * CM
  const w = v.max * CM + 30
  const top = 62
  const ticks = []
  for (let mm = 0; mm <= v.max * 10; mm += v.mm ? 1 : 5) {
    const len = mm % 10 === 0 ? 16 : mm % 5 === 0 ? 11 : 6
    ticks.push(<line key={mm} x1={x(mm)} x2={x(mm)} y1={top} y2={top + len} className="ruler-tick" />)
    if (mm % 10 === 0)
      ticks.push(
        <text key={`n${mm}`} x={x(mm)} y={top + 32} className="ruler-num">
          {mm / 10}
        </text>,
      )
  }
  const a = x(v.from)
  const b = x(v.to)
  return (
    <svg className="ruler" viewBox={`0 0 ${w} 104`} width={w} role="img" aria-hidden>
      <rect x="3" y={top} width={w - 6} height="40" rx="4" className="ruler-body" />
      {ticks}
      <line x1={a} x2={a} y1="40" y2={top} className="ruler-guide" />
      <line x1={b} x2={b} y1="40" y2={top} className="ruler-guide" />
      <rect x={a} y="20" width="8" height="20" className="pencil-eraser" />
      <rect x={a + 8} y="20" width={Math.max(0, b - a - 22)} height="20" className="pencil-body" />
      <path d={`M ${b - 14} 20 L ${b} 30 L ${b - 14} 40 Z`} className="pencil-wood" />
      <path d={`M ${b - 5} 27.5 L ${b} 30 L ${b - 5} 32.5 Z`} className="pencil-lead" />
    </svg>
  )
}

function Pan({ items, x, y }: { items: Weight[]; x: number; y: number }) {
  const w = 38
  const x0 = x - (items.length * w) / 2 + w / 2
  return (
    <g>
      <line x1={x} y1={y - 70} x2={x - 52} y2={y} className="bal-string" />
      <line x1={x} y1={y - 70} x2={x + 52} y2={y} className="bal-string" />
      <path d={`M ${x - 62} ${y} Q ${x} ${y + 20} ${x + 62} ${y} Z`} className="bal-pan" />
      {items.map((it, i) =>
        'e' in it ? (
          <text key={i} x={x0 + i * w} y={y - 2} className="bal-emoji">
            {it.e}
          </text>
        ) : (
          <g key={i}>
            <path d={`M ${x0 + i * w - 17} ${y} L ${x0 + i * w - 12} ${y - 30} L ${x0 + i * w + 12} ${y - 30} L ${x0 + i * w + 17} ${y} Z`} className="bal-weight" />
            <text x={x0 + i * w} y={y - 10} className="bal-label">
              {it.w}
            </text>
          </g>
        ),
      )}
    </g>
  )
}

export function Balance({ v }: { v: V<'balance'> }) {
  const dy = -v.tilt * 16
  const L = { x: 72, y: 60 + dy }
  const R = { x: 248, y: 60 - dy }
  return (
    <svg className="balance" viewBox="0 0 320 200" role="img" aria-hidden>
      <path d="M 125 190 L 195 190 L 180 172 L 140 172 Z" className="bal-stand" />
      <rect x="155" y="58" width="10" height="116" className="bal-stand" />
      <line x1={L.x} y1={L.y} x2={R.x} y2={R.y} className="bal-beam" />
      <circle cx="160" cy="60" r="7" className="bal-stand" />
      <Pan items={v.left} x={L.x} y={L.y + 70} />
      <Pan items={v.right} x={R.x} y={R.y + 70} />
    </svg>
  )
}

export function Thermo({ v }: { v: V<'thermo'> }) {
  const y = (t: number) => 240 - (t * 220) / v.max
  const ticks = []
  for (let t = 0; t <= v.max; t++) {
    const len = t % 10 === 0 ? 16 : t % 5 === 0 ? 11 : 6
    ticks.push(<line key={t} x1="72" x2={72 + len} y1={y(t)} y2={y(t)} className="thermo-tick" />)
    if (t % 10 === 0)
      ticks.push(
        <text key={`n${t}`} x="96" y={y(t) + 5} className="thermo-num">
          {t}
        </text>,
      )
  }
  return (
    <svg className="thermo" viewBox="0 0 140 290" role="img" aria-hidden>
      <rect x="50" y="10" width="22" height="240" rx="11" className="thermo-tube" />
      <circle cx="61" cy="262" r="20" className="thermo-bulb" />
      <rect x="56" y={y(v.value)} width="10" height={258 - y(v.value)} className="thermo-liquid" />
      {ticks}
      <text x="118" y="24" className="thermo-num">
        °C
      </text>
    </svg>
  )
}

import type { Visual } from '../game/types'

type Chart = Extract<Visual, { kind: 'chart' }>

const COLORS = ['#f2a65a', '#1ca9e8', '#58b82d', '#e0645c', '#a77bd8']
/** spinner sectors are labelled with coloured squares; paint them in that colour */
const SQUARE_COLORS: Record<string, string> = { '🟥': '#e0645c', '🟦': '#1ca9e8', '🟩': '#58b82d', '🟨': '#f2c84a' }

export function ChartView({ v }: { v: Chart }) {
  if (v.type === 'picto') return <Picto v={v} />
  if (v.type === 'pie') return <Pie v={v} />
  return <Axes v={v} />
}

function Picto({ v }: { v: Chart }) {
  return (
    <div className="picto" aria-hidden>
      {v.labels.map((label, i) => (
        <div className="picto-row" key={i}>
          <span className="picto-label">{label}</span>
          <span className="picto-symbols">
            {Array.from({ length: v.values[i] / v.step }, (_, j) => (
              <span key={j}>🙂</span>
            ))}
          </span>
        </div>
      ))}
      {v.step > 1 && <div className="picto-legend">🙂 = {v.step}</div>}
    </div>
  )
}

/** bar or line chart with a value axis */
function Axes({ v }: { v: Chart }) {
  const max = Math.max(...v.values)
  const top = Math.max(v.step, Math.ceil(max / v.step) * v.step)
  const H = 180
  const left = 40
  const colW = v.type === 'line' ? 56 : 66
  const W = left + v.labels.length * colW + 12
  const y = (val: number) => 10 + H - (val / top) * H
  const ticks = Array.from({ length: top / v.step + 1 }, (_, i) => i * v.step)
  const cx = (i: number) => left + colW * i + colW / 2
  return (
    <svg className={`chart ${v.type}`} viewBox={`0 0 ${W} ${H + 48}`} width={W * 1.3} role="img" aria-hidden>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={left} x2={W - 6} y1={y(t)} y2={y(t)} className={t === 0 ? 'chart-axis' : 'chart-grid'} />
          <text x={left - 6} y={y(t) + 4} className="chart-num">
            {t}
          </text>
        </g>
      ))}
      <line x1={left} x2={left} y1={6} y2={y(0)} className="chart-axis" />
      {v.type === 'bar' &&
        v.values.map((val, i) => <rect key={i} x={cx(i) - 20} y={y(val)} width="40" height={y(0) - y(val)} rx="3" fill={COLORS[i % COLORS.length]} className="chart-bar" />)}
      {v.type === 'line' && (
        <>
          <polyline points={v.values.map((val, i) => `${cx(i)},${y(val)}`).join(' ')} className="chart-line" />
          {v.values.map((val, i) => (
            <circle key={i} cx={cx(i)} cy={y(val)} r="5" className="chart-dot" />
          ))}
        </>
      )}
      {v.labels.map((label, i) => (
        <text key={i} x={cx(i)} y={H + 40} className={v.type === 'line' ? 'chart-day' : 'chart-label'}>
          {label}
        </text>
      ))}
    </svg>
  )
}

function Pie({ v }: { v: Chart }) {
  const total = v.values.reduce((a, b) => a + b, 0)
  const R = 84
  const pt = (u: number, r = R) => {
    const a = (u / total) * 2 * Math.PI - Math.PI / 2
    return [100 + r * Math.cos(a), 100 + r * Math.sin(a)]
  }
  let acc = 0
  const spinner = v.labels.every((l) => l in SQUARE_COLORS)
  return (
    <svg className="chart pie-chart" viewBox="0 0 200 200" role="img" aria-hidden>
      {v.values.map((val, i) => {
        const [x0, y0] = pt(acc)
        const [x1, y1] = pt(acc + val)
        const [lx, ly] = pt(acc + val / 2, R * 0.6)
        const d = val === total ? `M 100 ${100 - R} A ${R} ${R} 0 1 1 99.99 ${100 - R} Z` : `M 100 100 L ${x0} ${y0} A ${R} ${R} 0 ${val / total > 0.5 ? 1 : 0} 1 ${x1} ${y1} Z`
        acc += val
        return (
          <g key={i}>
            <path d={d} fill={spinner ? SQUARE_COLORS[v.labels[i]] : COLORS[i % COLORS.length]} className="pie-sector" />
            {!spinner && (
              <text x={lx} y={ly + 8} className="pie-label">
                {v.labels[i]}
              </text>
            )}
          </g>
        )
      })}
      {/* thin lines for every equal part, so the parts can be counted */}
      {Array.from({ length: total }, (_, u) => {
        const [x, y] = pt(u)
        return <line key={u} x1="100" y1="100" x2={x} y2={y} className="pie-part" />
      })}
      <circle cx="100" cy="100" r={R} className="pie-rim" />
      {spinner && <path d="M 100 100 L 96 60 L 100 48 L 104 60 Z" className="spinner-arrow" />}
      {spinner && <circle cx="100" cy="100" r="7" className="spinner-arrow" />}
    </svg>
  )
}

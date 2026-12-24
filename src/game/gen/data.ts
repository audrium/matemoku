/** Data and probability topics: charts1..charts4 (pictograms, bar, line and pie charts, likelihood, probability). */
import type { Ctx, Gen, Problem, Visual } from '../types'
import { chance, choice, numeric, options, pick, rand, shuffle } from '../util'
import { distinct } from './shared'

const SURVEYS = {
  fruit: ['🍎', '🍌', '🍐', '🍓', '🍇'],
  pet: ['🐶', '🐱', '🐰', '🐹', '🐟'],
  sport: ['⚽', '🏀', '🎾', '🏐', '🚴'],
  icecream: ['🍓', '🍫', '🍋', '🍦'],
} as const
type Survey = keyof typeof SURVEYS

interface Data {
  intro: string
  labels: string[]
  values: number[]
}

/** survey with distinct values: multiples of `unit` (or of unit/2 when `half`), at most `maxUnits` units each */
function survey(c: Ctx, count: number, unit: number, maxUnits: number, half = false): Data {
  const key = pick(Object.keys(SURVEYS) as Survey[])
  const labels = shuffle(SURVEYS[key]).slice(0, count)
  const q = half ? unit / 2 : unit
  const values = distinct(count, () => rand(1, maxUnits * (unit / q)) * q)
  return { intro: c.t.data.surveys[key], labels, values }
}

const chart = (type: 'bar' | 'picto', d: Data, step: number): Visual => ({ kind: 'chart', type, labels: d.labels, values: d.values, step })

/** how to read one value from the chart */
function readHint(c: Ctx, type: 'bar' | 'picto', step: number, e: string, v: number): string[] {
  const D = c.t.data
  if (type === 'picto') return step === 1 ? [D.hPicto1(e, String(v))] : [D.hSymbol(String(step)), `${v / step} ${c.mul} ${step} = ${v}`]
  if (v % step === 0) return [...(step > 1 ? [D.hScale(String(step))] : []), D.hBar(e, String(v))]
  const lo = v - (v % step)
  return [D.hScale(String(step)), D.hBetween(e, String(lo), String(lo + step), String(v))]
}

function howMany(c: Ctx, type: 'bar' | 'picto', step: number, maxUnits: number, half = false): Problem {
  const d = survey(c, rand(3, 4), step, maxUnits, half)
  const i = rand(0, d.labels.length - 1)
  const v = d.values[i]
  return numeric({
    prompt: `${d.intro} ${c.t.data.howMany(d.labels[i])}`,
    visual: chart(type, d, step),
    answer: v,
    likely: [v / step, v + step, v - step, ...d.values.filter((x) => x !== v)],
    min: 1,
    fmt: c.n,
    hint: readHint(c, type, step, d.labels[i], v),
  })
}

function extreme(c: Ctx, type: 'bar' | 'picto', step: number, maxUnits: number): Problem {
  const D = c.t.data
  const d = survey(c, 3 + rand(0, 1), step, maxUnits)
  const most = chance()
  const v = most ? Math.max(...d.values) : Math.min(...d.values)
  const e = d.labels[d.values.indexOf(v)]
  return choice({
    prompt: `${d.intro} ${most ? D.most : D.least}`,
    visual: chart(type, d, step),
    answer: e,
    wrong: d.labels.filter((x) => x !== e),
    hint: [most ? D.hMost(e, String(v)) : D.hLeast(e, String(v))],
  })
}

function difference(c: Ctx, type: 'bar' | 'picto', step: number, maxUnits: number, half = false): Problem {
  const d = survey(c, 3, step, maxUnits, half)
  const [i, j] = shuffle([0, 1, 2]).slice(0, 2).sort((x, y) => d.values[y] - d.values[x])
  const [a, b] = [d.values[i], d.values[j]]
  return numeric({
    prompt: `${d.intro} ${c.t.data.diff(d.labels[i], d.labels[j])}`,
    visual: chart(type, d, step),
    answer: a - b,
    likely: [a + b, a, b, (a - b) / step],
    min: 1,
    fmt: c.n,
    hint: [...readHint(c, type, step, d.labels[i], a).slice(-1), ...readHint(c, type, step, d.labels[j], b).slice(-1), `${a} − ${b} = ${a - b}`],
  })
}

function total(c: Ctx, type: 'bar' | 'picto', step: number, maxUnits: number, two = false, half = false): Problem {
  const d = survey(c, 3, step, maxUnits, half)
  const idx = two ? shuffle([0, 1, 2]).slice(0, 2).sort() : [0, 1, 2]
  const vs = idx.map((i) => d.values[i])
  const sum = vs.reduce((a, b) => a + b, 0)
  return numeric({
    prompt: `${d.intro} ${two ? c.t.data.sumTwo(d.labels[idx[0]], d.labels[idx[1]]) : c.t.data.total}`,
    visual: chart(type, d, step),
    answer: sum,
    likely: [sum + step, sum - step, Math.max(...d.values), sum / step],
    min: 1,
    fmt: c.n,
    hint: [...idx.map((i) => readHint(c, type, step, d.labels[i], d.values[i]).slice(-1)[0]), `${vs.join(' + ')} = ${sum}`],
  })
}

export const charts1: Gen = (level, c) => {
  if (level === 1) return howMany(c, 'picto', 1, 8)
  if (level === 2) return extreme(c, 'picto', 1, 8)
  if (level === 3) return howMany(c, 'bar', 1, 9)
  if (level === 4) return difference(c, 'bar', 1, 9)
  return total(c, pick(['bar', 'picto'] as const), 1, 6)
}

export const charts2: Gen = (level, c) => {
  if (level === 1) return howMany(c, 'picto', 2, 7)
  if (level === 2) return howMany(c, 'picto', pick([5, 10]), 6)
  if (level === 3) return howMany(c, 'bar', pick([2, 5, 10]), 8)
  if (level === 4) return difference(c, pick(['bar', 'picto'] as const), pick([2, 5, 10]), 7)
  return chance() ? total(c, 'bar', pick([5, 10]), 6) : extreme(c, 'bar', pick([2, 5, 10]), 8)
}

// ---------- grade 3: likelihood ----------

const BALLS = ['🔴', '🔵', '🟢', '🟡'] as const

function likelihood(c: Ctx): Problem {
  const D = c.t.data
  const kind = rand(0, 3) // impossible, unlikely, likely, certain
  const n = rand(6, 10)
  const target = rand(0, 3)
  const other = (target + rand(1, 3)) % 4
  const k = [0, rand(1, 2), n - rand(1, 2), n][kind]
  const items = shuffle([...Array<string>(k).fill(BALLS[target]), ...Array<string>(n - k).fill(BALLS[other])])
  return options({
    prompt: D.event(target),
    visual: { kind: 'objects', emoji: '', count: n, items },
    options: D.likely,
    answer: kind,
    hint: [[D.hImpossible, D.hUnlikely(String(k), String(n)), D.hLikely(String(k), String(n)), D.hCertain][kind]],
  })
}

function mostLikely(c: Ctx): Problem {
  const D = c.t.data
  const colors = shuffle([0, 1, 2, 3]).slice(0, 3)
  const counts = distinct(3, () => rand(1, 7))
  const items = shuffle(colors.flatMap((col, i) => Array<string>(counts[i]).fill(BALLS[col])))
  const most = chance()
  const v = most ? Math.max(...counts) : Math.min(...counts)
  const e = BALLS[colors[counts.indexOf(v)]]
  return choice({
    prompt: most ? D.mostLikely : D.leastLikely,
    visual: { kind: 'objects', emoji: '', count: items.length, items },
    answer: e,
    wrong: colors.map((col) => BALLS[col]).filter((x) => x !== e),
    hint: [D.hMoreLikely, `${e}: ${v}`],
  })
}

export const charts3: Gen = (level, c) => {
  if (level === 1) return howMany(c, 'bar', 2, 8, true)
  if (level === 2) return howMany(c, 'bar', pick([10, 20]), 6, true)
  if (level === 3) return chance() ? difference(c, 'bar', pick([2, 10]), 7, true) : total(c, 'bar', pick([2, 10]), 7, true, true)
  if (level === 4) return likelihood(c)
  return mostLikely(c)
}

// ---------- grade 4: line and pie charts, probability ----------

function temps(): number[] {
  return Array.from({ length: 5 }, () => rand(2, 12) * 2)
}

function lineRead(c: Ctx): Problem {
  const D = c.t.data
  const values = distinct(5, () => rand(2, 12) * 2)
  const i = rand(0, 4)
  return numeric({
    prompt: `${D.tempIntro} ${D.tempOn(D.daysAcc[i])}`,
    visual: { kind: 'chart', type: 'line', labels: D.days, values, step: 2 },
    answer: values[i],
    likely: [values[i] + 2, values[i] - 2, values[i] + 1, ...values.filter((_, j) => j !== i)],
    fmt: (x) => `${c.n(x)} °C`,
    hint: [D.hScale('2'), D.hLine(D.days[i], String(values[i]))],
  })
}

function lineChange(c: Ctx): Problem {
  const D = c.t.data
  const values = chance() ? distinct(5, () => rand(2, 12) * 2) : temps()
  if (chance() && new Set(values).size === 5) {
    const warm = chance()
    const v = warm ? Math.max(...values) : Math.min(...values)
    const i = values.indexOf(v)
    return choice({
      prompt: `${D.tempIntro} ${warm ? D.warmest : D.coldest}`,
      visual: { kind: 'chart', type: 'line', labels: D.days, values, step: 2 },
      answer: D.daysAcc[i],
      wrong: shuffle(D.daysAcc.filter((_, j) => j !== i)),
      hint: [warm ? D.hHighest : D.hLowest, D.hLine(D.days[i], String(v))],
    })
  }
  let i = rand(0, 3)
  let j = rand(i + 1, 4)
  if (values[i] === values[j]) values[j] += 2
  if (values[j] < values[i]) [i, j] = [j, i]
  const [a, b] = [values[i], values[j]]
  const [from, to] = [Math.min(i, j), Math.max(i, j)]
  return numeric({
    prompt: `${D.tempIntro} ${D.tempChange(D.daysGen[from], D.daysGen[to])}`,
    visual: { kind: 'chart', type: 'line', labels: D.days, values, step: 2 },
    answer: b - a,
    likely: [a + b, b, a, b - a + 2],
    min: 1,
    fmt: (x) => `${c.n(x)} °C`,
    hint: [D.hLine(D.days[i], String(a)), D.hLine(D.days[j], String(b)), `${b} − ${a} = ${b - a}`],
  })
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
const frac = (k: number, n: number) => {
  if (k === 0) return '0'
  if (k === n) return '1'
  const g = gcd(k, n)
  return `${k / g}/${n / g}`
}

const PIES: number[][] = [[2, 1, 1], [1, 1, 2], [4, 2, 1, 1], [3, 3, 2], [5, 2, 1], [2, 2, 3, 1], [4, 3, 1]]

function pie(c: Ctx, withTotal: boolean): Problem {
  const D = c.t.data
  const parts = shuffle(pick(PIES))
  const n = parts.reduce((a, b) => a + b, 0)
  const key = pick(Object.keys(SURVEYS) as Survey[])
  const labels = shuffle(SURVEYS[key]).slice(0, parts.length)
  const i = rand(0, parts.length - 1)
  const k = parts[i]
  const visual: Visual = { kind: 'chart', type: 'pie', labels, values: parts, step: 1 }
  const intro = c.t.data.surveys[key]
  if (!withTotal) {
    const wrongs = [...new Set([1, 2, 3, 4, 5, 6, 7].filter((x) => x < n).map((x) => frac(x, n)))].filter((f) => f !== frac(k, n))
    return choice({ prompt: `${intro} ${D.pieShare(labels[i])}`, visual, answer: frac(k, n), wrong: shuffle(wrongs), hint: [D.hPie(labels[i], String(k), String(n)), frac(k, n) !== `${k}/${n}` ? `${k}/${n} = ${frac(k, n)}` : `${k}/${n}`] })
  }
  const one = rand(2, 6)
  const all = n * one
  return numeric({
    prompt: `${intro} ${D.pieCount(all, labels[i])}`,
    visual,
    answer: k * one,
    likely: [one, all - k * one, k * one + one, all / k],
    min: 1,
    fmt: c.n,
    hint: [D.hPie(labels[i], String(k), String(n)), c.t.h.fracOfSteps(String(all), String(n), String(one), String(k), String(k * one), c.div, c.mul)],
  })
}

const SPINNER = ['🟥', '🟦', '🟩', '🟨']

function probability(c: Ctx): Problem {
  const D = c.t.data
  const f = rand(0, 3)
  let k: number, n: number, prompt: string, visual: Visual | undefined
  if (f <= 1) {
    n = 6
    const ev = rand(0, 4)
    const x = rand(1, 5)
    k = [1, 3, 6 - x, 0, 6][ev]
    prompt = D.die(ev, x)
    visual = { kind: 'objects', emoji: '🎲', count: 1 }
  } else if (f === 2) {
    const parts = shuffle(pick([[2, 1, 1], [3, 1], [2, 2, 2], [3, 2, 1], [4, 2, 2], [1, 1, 1, 1]]))
    n = parts.reduce((a, b) => a + b, 0)
    const i = rand(0, parts.length - 1)
    k = parts[i]
    prompt = D.spinner(i)
    visual = { kind: 'chart', type: 'pie', labels: SPINNER.slice(0, parts.length), values: parts, step: 1 }
  } else {
    const a = rand(1, 6)
    const b = rand(1, 6)
    n = a + b
    const target = rand(0, 1)
    k = [a, b][target]
    const cols = shuffle([0, 1, 2, 3]).slice(0, 2)
    prompt = D.event(cols[target], true)
    visual = { kind: 'objects', emoji: '', count: n, items: shuffle([...Array<string>(a).fill(BALLS[cols[0]]), ...Array<string>(b).fill(BALLS[cols[1]])]) }
  }
  const ans = frac(k, n)
  const wrong = [frac(Math.max(1, n - k), n), frac(1, n), '1/2', '0', '1', frac(Math.min(n - 1, k + 1), n)].filter((w) => w !== ans)
  return choice({
    prompt,
    visual,
    answer: ans,
    wrong: [...new Set(wrong)],
    hint: [D.hProbability, k === 0 ? D.hProbZero : k === n ? D.hProbOne : `${D.hFavourable(String(k), String(n))} ${k}/${n}${ans !== `${k}/${n}` ? ` = ${ans}` : ''}`],
  })
}

export const charts4: Gen = (level, c) => {
  if (level === 1) return lineRead(c)
  if (level === 2) return lineChange(c)
  if (level === 3) return pie(c, false)
  if (level === 4) return pie(c, true)
  return probability(c)
}

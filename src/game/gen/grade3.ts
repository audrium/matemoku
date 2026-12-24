import type { Ctx, Problem, Topic } from '../types'
import { BOX, MINUS, chance, choice, numeric, pick, rand, shuffle } from '../util'
import {
  addProblem,
  compareProblem,
  digitAtProblem,
  distinct,
  divProblem,
  expandedProblem,
  extremeProblem,
  missingProblem,
  mulProblem,
  orderProblem,
  roundProblem,
  subProblem,
} from './shared'
import { mixOf, wordMulDiv, wordMulti } from './word'
import { time3 } from './time'
import { perimeter3 } from './measure'
import { angles3 } from './geometry'
import { charts3 } from './data'

const numbers10k: Topic['gen'] = (level, c) => {
  const { n, t } = c
  const x = rand(1000, 9999)
  if (level === 1) return digitAtProblem(c, x, rand(0, 3))
  if (level === 2) return expandedProblem(c, rand(1, 9) * 1000 + pick([0, rand(1, 9)]) * 100 + rand(0, 9) * 10 + rand(0, 9))
  if (level === 3) {
    const y = chance() ? x + pick([-1000, -100, -10, 10, 100, 1000, 0]) : rand(1000, 9999)
    return compareProblem(c, n(x), x, n(y), y, [t.h.compareDigits])
  }
  if (level === 4) {
    const step = pick([1, 10, 100, 1000])
    const base = rand(1, 8) * 1000 + pick([999, 990, 900, rand(0, 999)])
    return chance() ? addProblem(c, base, step) : subProblem(c, base + step, step)
  }
  const digits = shuffle([rand(1, 9), rand(0, 9), rand(0, 9), rand(0, 9)])
  const perms = distinct(4, () => Number(shuffle(digits).join('')))
  const nums = perms.filter((v) => v >= 1000).length >= 3 ? perms.filter((v) => v >= 1000) : distinct(4, () => rand(1000, 9999))
  return extremeProblem(c, nums.slice(0, 4), chance())
}

function estimate(c: Ctx, place: 1 | 2, big: boolean): Problem {
  const { n, t } = c
  const unit = 10 ** place
  const r = (v: number) => Math.round(v / unit) * unit
  const lo = big ? 1000 : 10
  const a = rand(lo + unit, lo * 10 - unit)
  const b = rand(lo, a - unit)
  const add = chance()
  const answer = add ? r(a) + r(b) : r(a) - r(b)
  return numeric({
    prompt: t.q.estimate,
    expr: `${n(a)} ${add ? '+' : MINUS} ${n(b)} ≈ ${BOX}`,
    answer,
    likely: [add ? a + b : a - b, answer + unit, answer - unit],
    fmt: n,
    hint: [t.h.estimate, `${n(a)} ≈ ${n(r(a))}, ${n(b)} ≈ ${n(r(b))}`, `${n(r(a))} ${add ? '+' : MINUS} ${n(r(b))} = ${n(answer)}`],
  })
}

const round3: Topic['gen'] = (level, c) => {
  if (level === 1) return roundProblem(c, rand(11, 99), 1)
  if (level === 2) return roundProblem(c, rand(101, 999), 1)
  if (level === 3) return roundProblem(c, rand(101, 9999), 2)
  if (level === 4) return roundProblem(c, rand(1001, 9999), 3)
  return estimate(c, 1, false)
}

const mulround: Topic['gen'] = (level, c) => {
  if (level === 1) return mulProblem(c, rand(2, 99), pick([10, 100]))
  if (level === 2) return mulProblem(c, rand(2, 9) * 10, rand(2, 9))
  if (level === 3) {
    const big = chance() ? rand(2, 9) * 100 : rand(1, 2) * 1000
    return mulProblem(c, big, rand(2, Math.min(9, Math.floor(10000 / big))))
  }
  const d = rand(2, 9)
  const q = rand(2, 9) * pick([10, 100])
  if (level === 4) return divProblem(c, d * q, d)
  return chance() ? divProblem(c, d * q, d) : mulProblem(c, q, d)
}

const mul1: Topic['gen'] = (level, c) => {
  const b = rand(2, 9)
  let a: number
  if (level === 1) {
    const lim = Math.floor(9 / b)
    a = rand(1, Math.max(1, lim)) * 10 + rand(1, Math.max(1, lim))
  } else if (level === 2) a = rand(13, 99)
  else if (level === 3) a = rand(101, 333)
  else if (level === 4) a = rand(120, 999)
  else a = rand(1001, Math.floor(9999 / b))
  return mulProblem(c, a, b)
}

const div1: Topic['gen'] = (level, c) => {
  const d = rand(2, 9)
  const [lo, hi] = [
    [11, 33],
    [11, Math.floor(99 / d)],
    [Math.ceil(100 / d), Math.floor(999 / d)],
    [Math.ceil(1000 / d), Math.floor(9999 / d)],
    [11, Math.floor(9999 / d)],
  ][level - 1]
  let q = rand(lo, Math.max(lo, hi))
  if (level === 1) q = rand(1, 3) * 10 + rand(1, 3) // easy splits: 84 : 4
  if (d * q > 9999) q = Math.floor(9999 / d)
  return divProblem(c, d * q, d)
}

function remainderProblem(c: Ctx, d: number, a: number): Problem {
  const { n, t, mul } = c
  const q = Math.floor(a / d)
  const r = a % d
  const fmt = (qq: number, rr: number) => t.remainder(n(qq), n(rr))
  return choice({
    prompt: t.q.remainder,
    expr: `${n(a)} ${c.div} ${n(d)} = ${BOX}`,
    answer: fmt(q, r),
    wrong: shuffle([fmt(q + 1, r), fmt(q - 1, r + d > a ? r : r + d), fmt(q, (r + 1) % d), fmt(q, Math.max(0, r - 1)), fmt(q + 1, Math.max(0, d - r))]),
    hint: [t.h.remFind(n(d), n(a)), `${n(d)} ${mul} ${n(q)} = ${n(d * q)}`, `${n(a)} ${MINUS} ${n(d * q)} = ${n(r)}`, t.h.remLeft, `${t.h.answer}: ${fmt(q, r)}`],
  })
}

const remainder: Topic['gen'] = (level, c) => {
  const { n, t, mul } = c
  const d = level === 1 ? rand(2, 5) : rand(2, 9)
  const q = level <= 2 ? rand(1, 9) : rand(10, 30)
  const r = rand(1, d - 1)
  const a = d * q + r
  if (level <= 3) return remainderProblem(c, d, a)
  if (level === 4)
    return numeric({
      prompt: t.q.whatRemainder,
      expr: `${n(a)} ${c.div} ${n(d)}`,
      answer: r,
      likely: [r + 1, d - r, q],
      fmt: n,
      hint: [t.h.remFind(n(d), n(a)), `${n(d)} ${mul} ${n(q)} = ${n(d * q)}`, `${n(a)} ${MINUS} ${n(d * q)} = ${n(r)}`, t.h.remLeft],
    })
  return numeric({
    prompt: t.word.remainderBoxes(a, d),
    answer: q,
    likely: [q + 1, r, q - 1],
    fmt: n,
    hint: [t.h.remFind(n(d), n(a)), `${n(d)} ${mul} ${n(q)} = ${n(d * q)}`, `${n(a)} ${MINUS} ${n(d * q)} = ${n(r)}`, `${t.h.answer}: ${n(q)}`],
  })
}

// ---------- fractions ----------

const fr = (num: number, den: number) => `${num}/${den}`

function fractionShaded(c: Ctx): Problem {
  const { t } = c
  const den = rand(2, 10)
  const num = rand(1, den - 1)
  return choice({
    prompt: t.q.fracShaded,
    visual: { kind: 'fraction', num, den, shape: pick(['pie', 'bar'] as const) },
    answer: fr(num, den),
    wrong: shuffle([fr(den, num), fr(den - num, den), fr(num, den + 1), fr(num + 1, den), fr(num, den - num)]).filter((s) => !s.startsWith('0/')),
    hint: [t.h.fracMeaning(String(num), String(den)), t.h.partsOfShape(den, num)],
  })
}

const fractions: Topic['gen'] = (level, c) => {
  const { t, n, mul } = c
  if (level === 1) return fractionShaded(c)
  if (level === 2) {
    const den = rand(5, 10)
    const nums = distinct(Math.min(4, den - 1), () => rand(1, den - 1))
    const largest = chance()
    const sorted = [...nums].sort((a, b) => a - b)
    const ans = largest ? sorted[sorted.length - 1] : sorted[0]
    return choice({
      prompt: largest ? t.q.fracLargest : t.q.fracSmallest,
      answer: fr(ans, den),
      wrong: nums.filter((x) => x !== ans).map((x) => fr(x, den)),
      hint: [t.h.sameDen, sorted.map((x) => fr(x, den)).join(' < ')],
    })
  }
  if (level === 3) {
    const num = rand(1, 3)
    const [d1, d2] = distinct(2, () => rand(num + 1, 10))
    return compareProblem(c, fr(num, d1), num / d1, fr(num, d2), num / d2, [t.h.sameNum])
  }
  const a = rand(1, 3)
  const b = rand(a + 1, 5)
  const k = rand(2, 4)
  if (level === 4 || chance()) {
    const askNum = chance()
    return numeric({
      prompt: t.q.missing,
      expr: askNum ? `${fr(a, b)} = ${BOX}/${b * k}` : `${fr(a * k, b * k)} = ${a}/${BOX}`,
      answer: askNum ? a * k : b,
      likely: askNum ? [a + k, a * k + 1, b * k - a] : [b * k - a * k, b + k, b * k],
      min: 1,
      fmt: n,
      hint: [t.h.equivFrac(String(k)), `${a} ${mul} ${k} = ${a * k}`, `${b} ${mul} ${k} = ${b * k}`, `${fr(a, b)} = ${fr(a * k, b * k)}`],
    })
  }
  const d = rand(2, 10)
  const one = chance()
  return choice({
    prompt: t.q.solve,
    expr: `${fr(one ? d : 0, d)} = ${BOX}`,
    answer: one ? '1' : '0',
    wrong: [one ? '0' : '1', String(d), fr(1, d)],
    hint: [t.h.wholeFrac],
  })
}

const fracof: Topic['gen'] = (level, c) => {
  const { t, n, mul, div } = c
  const den = level === 1 ? rand(2, 4) : rand(2, 10)
  const num = level >= 3 && level !== 4 ? rand(1, den - 1) : 1
  const one = rand(2, 10)
  const x = one * den
  const ans = one * num
  const steps = t.h.fracOfSteps(n(x), String(den), n(one), String(num), n(ans), div, mul)
  if (level === 4)
    return numeric({
      prompt: t.q.wholeFromFrac(fr(1, den), n(one)),
      answer: x,
      likely: [one + den, x + one, Math.floor(one / den) || 1],
      fmt: n,
      hint: [t.h.wholeFromPart(n(one), String(den), n(x), mul)],
    })
  if (level === 5 && chance())
    return numeric({ prompt: t.word.fracClass(x, fr(num, den)), answer: ans, likely: [x - ans, one, ans + num], fmt: n, hint: [t.h.wordPlan, steps] })
  return numeric({ prompt: t.q.fracOf(fr(num, den), n(x)), answer: ans, likely: [x - ans, one, x * num, ans + 1], min: 1, fmt: n, hint: [steps] })
}

function equation(c: Ctx, level: number, big: boolean): Problem {
  const k = big ? 10 : 1
  if (level === 1) {
    const a = rand(10, 90) * k + rand(0, 9)
    return missingProblem(c, '+', a, rand(5, 90) * k, chance() ? 0 : 1, 'x')
  }
  if (level === 2) {
    const x = rand(20, 99) * k
    const y = rand(5, x / k - 1) * k
    return missingProblem(c, '-', x, y, chance() ? 0 : 1, 'x')
  }
  const a = rand(2, 9)
  const b = big ? rand(11, 99) : rand(2, 10)
  if (level === 3) return missingProblem(c, '*', a, b, chance() ? 0 : 1, 'x')
  if (level === 4) return missingProblem(c, ':', a * b, a, chance() ? 0 : 1, 'x')
  return equation(c, rand(1, 4), true)
}

const letters: Topic['gen'] = (level, c) => {
  const { n, t, mul, div } = c
  const L = pick(['a', 'b', 'x', 'y', 'm'])
  const v = rand(2, level === 5 ? 50 : 12)
  const k = rand(2, 9)
  const m = rand(3, 30)
  const forms: [string, string, number, string[]][] = [
    [`${L} + ${m}`, `${n(v)} + ${n(m)}`, v + m, []],
    [`${L} ${MINUS} ${k}`, `${n(v + k)} ${MINUS} ${n(k)}`, v, []],
    [`${k} ${mul} ${L}`, `${n(k)} ${mul} ${n(v)}`, k * v, []],
    [`${L} ${div} ${k}`, `${n(v * k)} ${div} ${n(k)}`, v, []],
    [`${k} ${mul} ${L} + ${m}`, `${n(k)} ${mul} ${n(v)} + ${n(m)}`, k * v + m, [`${n(k)} ${mul} ${n(v)} = ${n(k * v)}`, `${n(k * v)} + ${n(m)} = ${n(k * v + m)}`]],
    [`(${L} + ${m}) ${mul} ${k}`, `(${n(v)} + ${n(m)}) ${mul} ${n(k)}`, (v + m) * k, [`${n(v)} + ${n(m)} = ${n(v + m)}`, `${n(v + m)} ${mul} ${n(k)} = ${n((v + m) * k)}`]],
  ]
  const idx = level === 1 ? rand(0, 1) : level === 2 ? rand(2, 3) : level === 3 ? 4 : level === 4 ? 5 : rand(0, 5)
  const [expr, sub, value, steps] = forms[idx]
  const shown = idx === 1 ? v + k : idx === 3 ? v * k : v
  return numeric({
    prompt: t.q.letters(L, n(shown)),
    expr: `${expr} = ${BOX}`,
    answer: value,
    likely: [value + 1, value - k, shown],
    fmt: n,
    hint: [t.h.letterSub, sub, ...(steps.length ? steps : [`${sub} = ${n(value)}`])],
  })
}

export const grade3: Topic[] = [
  { id: 'numbers10k', icon: '🔢', gen: numbers10k },
  { id: 'round3', icon: '🎯', gen: round3 },
  { id: 'mulround', icon: '🔟', gen: mulround },
  { id: 'mul1', icon: '✖️', gen: mul1 },
  { id: 'div1', icon: '➗', gen: div1 },
  { id: 'remainder', icon: '🧺', gen: remainder },
  { id: 'order3', icon: '🧩', gen: (level, c) => orderProblem(c, level >= 3) },
  { id: 'fractions', icon: '🍰', gen: fractions },
  { id: 'fracof', icon: '🥧', gen: fracof },
  { id: 'equations3', icon: '⚖️', gen: (level, c) => equation(c, level, false) },
  { id: 'letters', icon: '🔤', gen: letters },
  { id: 'word3', icon: '📖', gen: (level, c) => (level <= 2 ? wordMulDiv(c, 10) : wordMulti(c, false)) },
  { id: 'time3', icon: '📅', gen: time3 },
  { id: 'perimeter3', icon: '📏', gen: perimeter3 },
  { id: 'angles3', icon: '📐', gen: angles3 },
  { id: 'charts3', icon: '🎲', gen: charts3 },
]
grade3.push({ id: 'mix', icon: '🎲', gen: mixOf(grade3) })

export { remainderProblem, equation, estimate, fractionShaded, fr }

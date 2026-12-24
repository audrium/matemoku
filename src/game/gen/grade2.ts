import type { Topic } from '../types'
import { BOX, MINUS, chance, choice, numeric, options, pick, rand, shuffle } from '../util'
import {
  addProblem,
  compareProblem,
  digitAtProblem,
  distinct,
  divProblem,
  expandedProblem,
  mulProblem,
  orderProblem,
  sequenceProblem,
  subProblem,
} from './shared'
import { mixOf, wordAddSub, wordMulDiv } from './word'
import { clock2 } from './time'
import { measure2 } from './measure'
import { shapes2 } from './geometry'
import { charts2 } from './data'

const numbers1000: Topic['gen'] = (level, c) => {
  const { n, t } = c
  const x = rand(101, 999)
  const [h, tt, o] = [Math.floor(x / 100), Math.floor(x / 10) % 10, x % 10]
  const likely = [o * 100 + tt * 10 + h, h * 100 + o * 10 + tt, x + 100, x - 10]
  if (level === 1)
    return numeric({ prompt: t.q.blocks, visual: { kind: 'blocks', hundreds: h, tens: tt, ones: o }, answer: x, likely, fmt: n, hint: [t.h.blocks, `${n(h * 100)} + ${n(tt * 10)} + ${n(o)} = ${n(x)}`] })
  if (level === 2) return numeric({ prompt: t.q.hto(h, tt, o), answer: x, likely, fmt: n, hint: [`${n(h * 100)} + ${n(tt * 10)} + ${n(o)} = ${n(x)}`] })
  if (level === 3) return expandedProblem(c, x)
  if (level === 4) {
    const y = chance(0.5) ? x + pick([-100, -10, -1, 1, 10, 100, 0]) : rand(101, 999)
    return compareProblem(c, n(x), x, n(y), y, [t.h.compareDigits])
  }
  return digitAtProblem(c, x, rand(0, 2))
}

const add1000: Topic['gen'] = (level, c) => {
  if (level === 1) {
    if (chance()) {
      const a = rand(1, 9) * 100
      return addProblem(c, a, rand(1, 10 - a / 100) * 100)
    }
    const a = rand(3, 9) * 10
    return addProblem(c, a, rand(11 - a / 10, 9) * 10)
  }
  if (level === 2) return addProblem(c, rand(15, 79), rand(12, 20) + rand(0, 9))
  if (level === 3) {
    const a = rand(100, 900)
    return addProblem(c, a, rand(5, Math.min(99, 999 - a)))
  }
  if (level === 4) {
    const a = rand(1, 7) * 100 + rand(0, 8) * 10 + rand(0, 8)
    return addProblem(c, a, rand(1, 8 - Math.floor(a / 100)) * 100 + rand(0, 9 - (Math.floor(a / 10) % 10)) * 10 + rand(0, 9 - (a % 10)))
  }
  const a = rand(150, 800)
  return addProblem(c, a, rand(100, 999 - a))
}

const sub1000: Topic['gen'] = (level, c) => {
  if (level === 1) {
    if (chance()) {
      const a = rand(2, 10) * 100
      return subProblem(c, a, rand(1, a / 100 - 1) * 100)
    }
    const a = rand(11, 18) * 10
    return subProblem(c, a, rand(a / 10 - 9, 9) * 10)
  }
  if (level === 2) {
    const a = rand(30, 99)
    return subProblem(c, a, rand(11, a - 10))
  }
  if (level === 3) {
    const a = rand(120, 999)
    return subProblem(c, a, rand(5, 99))
  }
  if (level === 4) {
    const [h, tt, o] = [rand(3, 9), rand(1, 9), rand(1, 9)]
    return subProblem(c, h * 100 + tt * 10 + o, rand(1, h - 1) * 100 + rand(0, tt) * 10 + rand(0, o))
  }
  const a = rand(300, 1000)
  return subProblem(c, a, rand(101, a - 50))
}

const TABLES = [
  [2, 10, 1, 0],
  [3, 4, 5],
  [6, 7],
  [8, 9],
  [2, 3, 4, 5, 6, 7, 8, 9],
]

const mul: Topic['gen'] = (level, c) => {
  const a = pick(TABLES[level - 1])
  const b = rand(level === 1 ? 1 : 2, 10)
  const p = chance() ? mulProblem(c, a, b) : mulProblem(c, b, a)
  if (level === 1 && a > 0 && a <= 5 && b <= 5) p.visual = { kind: 'objects', emoji: pick(['🍎', '⭐', '🍪', '🌸']), count: a * b, group: b }
  return p
}

const div: Topic['gen'] = (level, c) => {
  const d = pick(TABLES[level - 1].filter((x) => x > 0))
  const q = rand(level === 5 && chance(0.1) ? 0 : 1, 10)
  return divProblem(c, d * q, d)
}

const evenodd: Topic['gen'] = (level, c) => {
  const { n, t } = c
  if (level <= 3) {
    const x = rand(1, [20, 100, 1000][level - 1])
    const even = x % 2 === 0
    return options({
      prompt: t.q.evenOdd(n(x)),
      expr: n(x),
      visual: level === 1 && x <= 12 ? { kind: 'objects', emoji: '🧦', count: x, group: 2 } : undefined,
      options: [t.even, t.odd],
      answer: even ? 0 : 1,
      hint: [t.h.evenRule, t.h.lastDigit(n(x), String(x % 10), even)],
    })
  }
  const wantEven = level === 4
  const max = 1000
  const target = rand(1, max / 2) * 2 - (wantEven ? 0 : 1)
  const others = distinct(3, () => rand(1, max / 2) * 2 - (wantEven ? 1 : 0))
  return choice({
    prompt: wantEven ? t.q.whichEven : t.q.whichOdd,
    answer: n(target),
    wrong: others.map((x) => n(x)),
    hint: [t.h.evenRule, t.h.lastDigit(n(target), String(target % 10), wantEven)],
  })
}

const PARTS = [2, 3, 4, 8]

const parts: Topic['gen'] = (level, c) => {
  const { n, t, mul, div } = c
  const den = pick(level === 2 ? [2] : level === 3 ? [3] : level === 4 ? [4, 8] : PARTS)
  if (level === 1) {
    const d = pick(PARTS)
    return choice({
      prompt: t.q.partShaded,
      visual: { kind: 'fraction', num: 1, den: d, shape: pick(['pie', 'bar'] as const) },
      answer: t.partNames[d],
      wrong: PARTS.filter((x) => x !== d).map((x) => t.partNames[x]),
      hint: [t.h.partsOfShape(d, 1), t.h.partMeaning(t.partNames[d], String(d))],
    })
  }
  const part = rand(1, den === 8 ? 5 : 10)
  const whole = part * den
  if (level === 5 && chance()) {
    return numeric({
      prompt: t.q.wholeFromPart(t.partNames[den], n(part)),
      answer: whole,
      likely: [part + den, Math.max(1, Math.floor(part / den)), whole + part],
      fmt: n,
      hint: [t.h.wholeFromPart(n(part), String(den), n(whole), mul)],
    })
  }
  return numeric({
    prompt: t.q.partOf(t.partAcc[den], n(whole)),
    visual: whole <= 16 ? { kind: 'objects', emoji: pick(['🍬', '🍓', '🥕', '🧁']), count: whole, group: part } : undefined,
    answer: part,
    likely: [whole - part, part + 1, whole / 2],
    fmt: n,
    min: 1,
    hint: [t.h.partOf(n(whole), String(den), n(part), div)],
  })
}

const NOTES = [100, 200, 500, 1000, 2000]

const money2: Topic['gen'] = (level, c) => {
  const { t, money, n } = c
  if (level <= 2) {
    const values =
      level === 1
        ? shuffle(NOTES).slice(0, rand(2, 3))
        : [pick([100, 200, 500]), pick([10, 20, 50]), pick([1, 2, 5, 10, 20, 50])]
    values.sort((a, b) => b - a)
    const total = values.reduce((a, b) => a + b, 0)
    return numeric({
      prompt: t.q.coins,
      visual: { kind: 'coins', values },
      answer: total,
      likely: [total + 100, total - 100, total + 10, total - 10],
      min: 1,
      fmt: money,
      hint: [t.h.money, `${values.map(money).join(' + ')} = ${money(total)}`],
    })
  }
  if (level === 3) {
    const e = rand(1, 9)
    const ct = rand(1, 19) * 5
    const total = e * 100 + ct
    return numeric({
      prompt: t.q.toCents,
      expr: `${e} € ${ct} ct = ${BOX} ct`,
      answer: total,
      likely: [e * 10 + ct, e + ct, total + 100],
      fmt: n,
      hint: [t.h.money, `${e} € = ${n(e * 100)} ct`, `${n(e * 100)} + ${n(ct)} = ${n(total)}`],
    })
  }
  const item = pick(t.word.bigItems)
  const price = rand(4, 19) * 100 + pick([0, 50])
  if (level === 4) {
    const d = rand(1, 3) * 100 + pick([0, 50])
    const cheaper = chance()
    const answer = cheaper ? price - d : price + d
    return numeric({
      prompt: (cheaper ? t.word.cheaper : t.word.pricier)(item, money(price), money(d)),
      answer,
      likely: [cheaper ? price + d : price - d, answer + 100, answer - 50],
      min: 1,
      fmt: money,
      hint: [t.h.wordPlan, `${money(price)} ${cheaper ? MINUS : '+'} ${money(d)} = ${money(answer)}`],
    })
  }
  const paid = price <= 1000 ? 1000 : 2000
  return numeric({
    prompt: t.word.change(item, money(price), money(paid)),
    answer: paid - price,
    likely: [paid - price + 100, paid - price - 50, price],
    min: 1,
    fmt: money,
    hint: [t.h.wordPlan, `${money(paid)} ${MINUS} ${money(price)} = ${money(paid - price)}`],
  })
}

const seq2: Topic['gen'] = (level, c) => {
  if (level === 1) return sequenceProblem(c, rand(0, 50), rand(2, 10))
  if (level === 2) {
    const step = rand(2, 10)
    return sequenceProblem(c, rand(step * 4, 100), -step)
  }
  if (level === 3) return sequenceProblem(c, rand(0, 50) * 10, pick([10, 100, 50, 20, 25]))
  if (level === 4) return sequenceProblem(c, rand(1, 5), 2, 5, true)
  return sequenceProblem(c, rand(1, 3), pick([3, 10]), pick([4, 5]), true)
}

export const grade2: Topic[] = [
  { id: 'numbers1000', icon: '🔢', gen: numbers1000 },
  { id: 'add1000', icon: '➕', gen: add1000 },
  { id: 'sub1000', icon: '➖', gen: sub1000 },
  { id: 'mul', icon: '✖️', gen: mul },
  { id: 'div', icon: '➗', gen: div },
  { id: 'evenodd', icon: '🧦', gen: evenodd },
  { id: 'order2', icon: '🧩', gen: (level, c) => orderProblem(c, level >= 4) },
  { id: 'parts', icon: '🍕', gen: parts },
  { id: 'money2', icon: '💶', gen: money2 },
  { id: 'seq2', icon: '🐾', gen: seq2 },
  { id: 'word2', icon: '📖', gen: (level, c) => (level <= 2 ? wordAddSub(c, level === 1 ? 100 : 1000, true) : wordMulDiv(c, level === 3 ? 5 : 10)) },
  { id: 'clock2', icon: '⏰', gen: clock2 },
  { id: 'measure2', icon: '🌡️', gen: measure2 },
  { id: 'shapes2', icon: '🧊', gen: shapes2 },
  { id: 'charts2', icon: '📊', gen: charts2 },
]
grade2.push({ id: 'mix', icon: '🎲', gen: mixOf(grade2) })

import type { Ctx, Problem, Topic } from '../types'
import { BOX, MINUS, chance, numeric, pick, rand } from '../util'
import { addHint, addProblem, compareProblem, missingProblem, sequenceProblem, subProblem } from './shared'
import { wordAddSub, mixOf } from './word'
import { clock1 } from './time'
import { length1, mass1 } from './measure'
import { shapes1 } from './geometry'
import { charts1 } from './data'

const EMOJI = ['🍎', '⭐', '🐟', '🌸', '🍓', '🎈', '🐞', '🍪', '⚽', '🦋']

function countObjects(c: Ctx, min: number, max: number): Problem {
  const count = rand(min, max)
  return numeric({
    prompt: c.t.q.howMany,
    visual: { kind: 'objects', emoji: pick(EMOJI), count, group: count > 10 ? 10 : 5 },
    answer: count,
    likely: [count + 1, count - 1, count + 2],
    min: 1,
    fmt: (x) => c.n(x),
    hint: [c.t.h.countObjects, c.t.h.counted(c.n(count))],
  })
}

function neighbour(c: Ctx, max: number): Problem {
  const after = chance()
  const x = after ? rand(0, max - 1) : rand(1, max)
  const answer = after ? x + 1 : x - 1
  return numeric({
    prompt: after ? c.t.q.after(c.n(x)) : c.t.q.before(c.n(x)),
    answer,
    likely: [after ? x - 1 : x + 1, x, answer + 10],
    fmt: (v) => c.n(v),
    hint: [after ? c.t.h.nextIs : c.t.h.prevIs, `${c.n(x)} ${after ? '+' : MINUS} 1 = ${c.n(answer)}`],
  })
}

const count: Topic['gen'] = (level, c) => {
  if (level === 1) return countObjects(c, 1, 5)
  if (level === 2) return countObjects(c, 5, 10)
  if (level === 3) return countObjects(c, 10, 20)
  if (level === 4) return neighbour(c, 20)
  return chance() ? countObjects(c, 8, 20) : neighbour(c, 20)
}

const compare: Topic['gen'] = (level, c) => {
  const { n } = c
  if (level <= 3) {
    const max = [10, 20, 100][level - 1]
    const a = rand(0, max)
    const b = chance(0.15) ? a : rand(0, max)
    return compareProblem(c, n(a), a, n(b), b)
  }
  const sumPair = () => {
    const x = rand(1, 9)
    const y = rand(1, 10 - x + (level === 5 ? 10 : 0))
    return [x, y]
  }
  const [a, b] = sumPair()
  if (level === 4) {
    const r = chance(0.3) ? a + b : a + b + rand(-2, 2)
    return compareProblem(c, `${n(a)} + ${n(b)}`, a + b, n(r), r, [`${n(a)} + ${n(b)} = ${n(a + b)}`])
  }
  const [x, y] = chance(0.3) ? [b, a] : sumPair()
  return compareProblem(c, `${n(a)} + ${n(b)}`, a + b, `${n(x)} + ${n(y)}`, x + y, [
    `${n(a)} + ${n(b)} = ${n(a + b)}`,
    `${n(x)} + ${n(y)} = ${n(x + y)}`,
  ])
}

const add10: Topic['gen'] = (level, c) => {
  const s = rand(level === 1 ? 2 : 3, level === 1 ? 5 : 10)
  const a = rand(level === 5 ? 0 : 1, s - (level === 5 ? 0 : 1))
  const p = addProblem(c, a, s - a)
  if (level <= 2) p.visual = { kind: 'objects', emoji: pick(EMOJI), count: s, group: a || undefined }
  if (level === 4) {
    const x = rand(1, 4)
    const y = rand(1, 3)
    const z = rand(1, 10 - x - y)
    return numeric({
      prompt: c.t.q.solve,
      expr: `${x} + ${y} + ${z} = ${BOX}`,
      answer: x + y + z,
      likely: [x + y, y + z, x + y + z + 1],
      fmt: (v) => c.n(v),
      hint: [`${x} + ${y} = ${x + y}`, `${x + y} + ${z} = ${x + y + z}`],
    })
  }
  return p
}

const sub10: Topic['gen'] = (level, c) => {
  const a = rand(level === 1 ? 2 : 3, level === 1 ? 5 : 10)
  const b = rand(level === 5 ? 0 : 1, level === 5 ? a : a - 1)
  if (level === 4) {
    const x = rand(6, 10)
    const y = rand(1, 3)
    const z = rand(1, x - y - 1)
    return numeric({
      prompt: c.t.q.solve,
      expr: `${x} ${MINUS} ${y} ${MINUS} ${z} = ${BOX}`,
      answer: x - y - z,
      likely: [x - y, x - z, x - y + z],
      fmt: (v) => c.n(v),
      hint: [`${x} ${MINUS} ${y} = ${x - y}`, `${x - y} ${MINUS} ${z} = ${x - y - z}`],
    })
  }
  const p = subProblem(c, a, b)
  if (level <= 2) p.visual = { kind: 'objects', emoji: pick(EMOJI), count: a, crossed: b }
  return p
}

const add20: Topic['gen'] = (level, c) => {
  if (level === 1) return addProblem(c, 10, rand(1, 10))
  if (level === 2) {
    const a = rand(11, 17)
    return addProblem(c, a, rand(1, 19 - a))
  }
  if (level === 3) return addProblem(c, rand(8, 9), rand(3, 9))
  const a = rand(4, 9)
  const b = rand(11 - a, 9)
  if (level === 4 || chance()) return chance() ? addProblem(c, a, b) : addProblem(c, b, a)
  const x = rand(2, 9)
  const y = rand(1, 9)
  const z = rand(1, 20 - x - y > 0 ? Math.min(9, 20 - x - y) : 1)
  return numeric({
    prompt: c.t.q.solve,
    expr: `${x} + ${y} + ${z} = ${BOX}`,
    answer: x + y + z,
    likely: [x + y, x + y + z + 10, x + y + z - 1],
    fmt: (v) => c.n(v),
    hint: [`${x} + ${y} = ${x + y}`, ...addHint(c, x + y, z)],
  })
}

const sub20: Topic['gen'] = (level, c) => {
  if (level === 1) {
    const a = rand(12, 19)
    return subProblem(c, a, rand(1, a - 10))
  }
  if (level === 2) {
    const a = rand(11, 20)
    return chance() ? subProblem(c, a, 10) : subProblem(c, a, a - 10)
  }
  const a = rand(11, level === 3 ? 14 : 18)
  const b = rand(a - 9, 9)
  if (level <= 4 || chance()) return subProblem(c, a, Math.max(b, (a % 10) + 1))
  return subProblem(c, rand(11, 20), rand(1, 10))
}

const missing1: Topic['gen'] = (level, c) => {
  if (level === 1) {
    const x = rand(0, 9)
    return missingProblem(c, '+', x, rand(1, 10 - Math.max(x, 1)), 0)
  }
  if (level === 2) {
    const x = rand(1, 9)
    return missingProblem(c, '+', x, rand(0, 10 - x), 1)
  }
  if (level === 3) {
    const x = rand(3, 10)
    return missingProblem(c, '-', x, rand(1, x), 1)
  }
  if (level === 4) {
    const r = rand(1, 10)
    return missingProblem(c, '-', r + rand(1, 10), rand(1, 10), 0)
  }
  const op = pick(['+', '-'] as const)
  const x = rand(5, 20)
  const y = op === '+' ? rand(1, 20 - x || 1) : rand(1, x)
  return missingProblem(c, op, x, y, pick([0, 1] as const))
}

const tens: Topic['gen'] = (level, c) => {
  const { n, t } = c
  const x = rand(11, 99)
  const tt = Math.floor(x / 10)
  const o = x % 10
  const hint = [`${n(tt * 10)} + ${n(o)} = ${n(x)}`]
  const likely = [o * 10 + tt, tt + o, x + 10, x - 10]
  if (level === 1)
    return numeric({ prompt: t.q.blocks, visual: { kind: 'blocks', hundreds: 0, tens: tt, ones: o }, answer: x, likely, fmt: n, hint: [t.h.blocks, ...hint] })
  if (level === 2) return numeric({ prompt: t.q.tensOnes(tt, o), answer: x, likely, fmt: n, hint })
  if (level === 3)
    return numeric({ prompt: t.q.howManyTens(n(x)), answer: tt, likely: [o, tt + 1, x], fmt: n, hint: [t.h.places, ...hint] })
  if (level === 4) return missingProblem(c, '+', tt * 10, o, chance() ? 1 : 0)
  return chance() ? compareProblem(c, n(x), x, n(o * 10 + tt), o * 10 + tt, [t.h.compareDigits]) : neighbour(c, 99)
}

const addsub100: Topic['gen'] = (level, c) => {
  if (level === 1) {
    const a = rand(1, 8) * 10
    const b = rand(1, 10 - a / 10) * 10
    return chance() ? addProblem(c, a, b) : subProblem(c, a + b, b)
  }
  if (level === 2) {
    const a = rand(2, 9) * 10 + rand(0, 8)
    return addProblem(c, a, rand(1, 9 - (a % 10)))
  }
  if (level === 3) {
    const a = rand(2, 9) * 10 + rand(1, 9)
    return subProblem(c, a, rand(1, a % 10))
  }
  const a = rand(1, 8) * 10 + rand(0, 8)
  const b = rand(1, 9 - Math.floor(a / 10)) * 10 + rand(0, 9 - (a % 10))
  if (level === 4) return addProblem(c, a, b)
  return subProblem(c, a + b, chance() ? b : a)
}

const seq1: Topic['gen'] = (level, c) => {
  const step = [pick([1, 2]), pick([2, -1]), pick([5, 10]), pick([3, -2]), pick([-5, -10, 3])][level - 1]
  const len = 5
  const start = step > 0 ? rand(0, 20) : rand(-step * (len - 1), -step * (len - 1) + 20)
  return sequenceProblem(c, start, step, len)
}

const COINS1 = [1, 2, 5, 10, 20, 50]

const money1: Topic['gen'] = (level, c) => {
  const { t } = c
  const fmt = c.money
  if (level <= 2) {
    const values = level === 1 ? [pick([1, 2, 5, 10]), pick([1, 2, 5])] : [pick(COINS1), pick([10, 20]), pick([1, 2, 5, 10])]
    const total = values.reduce((a, b) => a + b, 0)
    return numeric({
      prompt: t.q.coins,
      visual: { kind: 'coins', values: values.sort((a, b) => b - a) },
      answer: total,
      likely: [total + 1, total - 1, total + 10, values.length],
      min: 1,
      fmt,
      hint: [`${values.map(fmt).join(' + ')} = ${fmt(total)}`],
    })
  }
  const [ia, ib] = [pick(t.word.items), pick(t.word.items)]
  if (level === 3) {
    const pa = rand(1, 9) * 5
    const pb = rand(1, (100 - pa) / 5 - 1) * 5
    return numeric({
      prompt: t.word.priceTotal(ia, fmt(pa), ib === ia ? pick(t.word.items.filter((x) => x !== ia)) : ib, fmt(pb)),
      answer: pa + pb,
      likely: [pa + pb + 10, pa + pb - 10, Math.abs(pa - pb)],
      min: 1,
      fmt,
      hint: [t.h.wordPlan, `${fmt(pa)} + ${fmt(pb)} = ${fmt(pa + pb)}`],
    })
  }
  if (level === 4) {
    const paid = pick([20, 50, 100])
    const price = rand(1, paid / 5 - 1) * 5
    return numeric({
      prompt: t.word.change(ia, fmt(price), fmt(paid)),
      answer: paid - price,
      likely: [paid + price, paid - price + 10, paid - price - 10],
      min: 1,
      fmt,
      hint: [t.h.wordPlan, `${fmt(paid)} ${MINUS} ${fmt(price)} = ${fmt(paid - price)}`],
    })
  }
  const x = rand(1, 19) * 5
  return numeric({
    prompt: t.q.toEuro,
    expr: `${fmt(x)} + ${BOX} = ${fmt(100)}`,
    answer: 100 - x,
    likely: [110 - x, 90 - x, x],
    min: 1,
    fmt,
    hint: [t.h.money, `100 ${MINUS} ${x} = ${100 - x}`],
  })
}

const word1: Topic['gen'] = (level, c) => wordAddSub(c, [10, 10, 20, 20, 100][level - 1], level >= 3)

export const grade1: Topic[] = [
  { id: 'count', icon: '🔢', gen: count },
  { id: 'compare', icon: '⚖️', gen: compare },
  { id: 'add10', icon: '➕', gen: add10 },
  { id: 'sub10', icon: '➖', gen: sub10 },
  { id: 'add20', icon: '🧮', gen: add20 },
  { id: 'sub20', icon: '🍂', gen: sub20 },
  { id: 'missing1', icon: '❓', gen: missing1 },
  { id: 'tens', icon: '🧱', gen: tens },
  { id: 'addsub100', icon: '💯', gen: addsub100 },
  { id: 'seq1', icon: '🐾', gen: seq1 },
  { id: 'money1', icon: '🪙', gen: money1 },
  { id: 'word1', icon: '📖', gen: word1 },
  { id: 'clock1', icon: '🕐', gen: clock1 },
  { id: 'length1', icon: '📏', gen: length1 },
  { id: 'mass1', icon: '🍉', gen: mass1 },
  { id: 'shapes1', icon: '🔺', gen: shapes1 },
  { id: 'charts1', icon: '📊', gen: charts1 },
]
grade1.push({ id: 'mix', icon: '🎲', gen: mixOf(grade1) })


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
  mulProblem,
  roundProblem,
  listSep,
  sequenceProblem,
  subProblem,
} from './shared'
import { equation, fr, remainderProblem } from './grade3'
import { mixOf, wordMulti } from './word'
import { speed4, area4 } from './measure'
import { triangles4 } from './geometry'
import { charts4 } from './data'

const numbersM: Topic['gen'] = (level, c) => {
  const { n, t } = c
  const x = rand(100000, 999999)
  if (level === 1) return digitAtProblem(c, x, rand(0, 5))
  if (level === 2) {
    const v = rand(1, 9) * 100000 + pick([0, rand(1, 9)]) * 10000 + rand(0, 9) * 1000 + pick([0, rand(1, 9)]) * 100 + rand(0, 9)
    return expandedProblem(c, v)
  }
  if (level === 3) {
    const y = chance() ? x + pick([-100000, -10000, -1000, 1000, 10000, 0]) : rand(10000, 999999)
    return compareProblem(c, n(x), x, n(Math.max(0, y)), Math.max(0, y), [t.h.compareDigits])
  }
  if (level === 4) {
    const k = rand(2, 999)
    return choice({
      prompt: t.q.abbr,
      expr: `${n(k)} ${t.thousandAbbr}`,
      answer: n(k * 1000),
      wrong: [n(k * 100), n(k * 10000), n(k * 1000000), n(k * 10)],
      hint: [t.h.abbr(t.thousandAbbr, n(1000)), `${n(k)} ${c.mul} ${n(1000)} = ${n(k * 1000)}`],
    })
  }
  return extremeProblem(c, distinct(4, () => rand(10, 99) * 10000 + rand(0, 9999)), chance())
}

const roundM: Topic['gen'] = (level, c) => {
  const { n, t } = c
  if (level === 1) return roundProblem(c, rand(10001, 99999), 3)
  if (level === 2) return roundProblem(c, rand(10001, 999999), 3)
  if (level === 3) return roundProblem(c, rand(10001, 999999), 4)
  if (level === 4) return roundProblem(c, rand(100001, 949999), 5)
  const r = (v: number) => Math.round(v / 1000) * 1000
  const a = rand(20000, 90000)
  const b = rand(1000, 19000)
  const add = chance()
  const answer = add ? r(a) + r(b) : r(a) - r(b)
  return numeric({
    prompt: t.q.round(t.placeGen[3]),
    expr: `${n(a)} ${add ? '+' : MINUS} ${n(b)} ≈ ${BOX}`,
    answer,
    likely: [answer + 1000, answer - 1000, add ? a + b : a - b],
    fmt: n,
    hint: [t.h.estimate, `${n(a)} ≈ ${n(r(a))}, ${n(b)} ≈ ${n(r(b))}`, `${n(r(a))} ${add ? '+' : MINUS} ${n(r(b))} = ${n(answer)}`],
  })
}

const addsubM: Topic['gen'] = (level, c) => {
  const [lo, hi] = [
    [1000, 9999],
    [1000, 9999],
    [10000, 99999],
    [10000, 99999],
    [100000, 999999],
  ][level - 1]
  const a = rand(lo, hi)
  const b = rand(lo, hi)
  const add = level === 1 || level === 3 || (level === 5 && chance())
  if (add) return addProblem(c, Math.min(a, b), Math.min(Math.max(a, b), 999999 - Math.min(a, b)))
  return subProblem(c, Math.max(a, b), Math.min(a, b))
}

const mul2: Topic['gen'] = (level, c) => {
  if (level === 1) return mulProblem(c, rand(12, 99), rand(2, 9) * 10)
  if (level === 2) return mulProblem(c, rand(11, 19), rand(11, 19))
  if (level === 3) return mulProblem(c, rand(21, 99), rand(12, 99))
  if (level === 4) return mulProblem(c, rand(101, 999), rand(11, 99))
  return chance() ? mulProblem(c, rand(1001, 9999), rand(11, 99)) : mulProblem(c, rand(101, 999), rand(11, 99))
}

const divM: Topic['gen'] = (level, c) => {
  const d = rand(2, 9)
  if (level === 1) return divProblem(c, d * rand(Math.ceil(100 / d), Math.floor(999 / d)), d)
  if (level === 2) return divProblem(c, d * rand(Math.ceil(1000 / d), Math.floor(9999 / d)), d)
  if (level === 3) {
    const dd = rand(2, 9) * 10
    return divProblem(c, dd * rand(11, 99), dd)
  }
  if (level === 4) return divProblem(c, d * rand(Math.ceil(10000 / d), Math.floor(99999 / d)), d)
  return remainderProblem(c, d, d * rand(20, 300) + rand(1, d - 1))
}

// ---------- mixed numbers ----------

const mixedStr = (w: number, num: number, den: number) => (num === 0 ? String(w) : w === 0 ? fr(num, den) : `${w} ${fr(num, den)}`)

const mixed: Topic['gen'] = (level, c) => {
  const { t } = c
  const den = rand(2, 8)
  const num = rand(1, den - 1)
  const w = rand(1, level === 1 ? 3 : 9)
  if (level === 1)
    return choice({
      prompt: t.q.mixedShaded,
      visual: { kind: 'fraction', num, den, wholes: w },
      answer: mixedStr(w, num, den),
      wrong: shuffle([mixedStr(w + 1, num, den), mixedStr(w, den - num, den), fr(num, den), mixedStr(w, num, den + 1), mixedStr(Math.max(1, w - 1), num, den)]),
      hint: [t.h.mixedMeaning, t.h.mixedCount(String(w), fr(num, den))],
    })
  if (level === 2) {
    const w2 = chance(0.5) ? w : rand(1, 9)
    const n2 = rand(1, den - 1)
    return compareProblem(c, mixedStr(w, num, den), w + num / den, mixedStr(w2, n2, den), w2 + n2 / den, [t.h.mixedCompare])
  }
  if (level === 3) {
    if (chance(0.3))
      return numeric({ prompt: t.q.wholeAsFrac, expr: `${w} = ${BOX}/1`, answer: w, likely: [1, w + 1, 10 * w], min: 1, fmt: String, hint: [t.h.natAsFrac, `${w} = ${fr(w, 1)}`] })
    const up = num * 2 >= den
    return numeric({
      prompt: t.q.roundWhole,
      expr: `${mixedStr(w, num, den)} ≈ ${BOX}`,
      answer: up ? w + 1 : w,
      likely: [up ? w : w + 1, w + 2, Math.max(0, w - 1)],
      fmt: String,
      hint: [t.h.roundMixed, `${fr(num, den)} ${up ? '≥' : '<'} ${fr(1, 2)}`, `${mixedStr(w, num, den)} ≈ ${up ? w + 1 : w}`],
    })
  }
  // add / subtract mixed numbers with the same denominator, no regrouping
  const d = rand(3, 10)
  const a1 = rand(1, d - 2)
  const b1 = rand(1, d - 1 - a1)
  const w1 = rand(1, 6)
  const w2 = rand(1, 5)
  const add = level === 4 || chance()
  const [A, B] = add ? [[w1, a1], [w2, b1]] : [[w1 + w2, a1 + b1], [w2, b1]]
  const [rw, rn] = add ? [w1 + w2, a1 + b1] : [w1, a1]
  return choice({
    prompt: t.q.solve,
    expr: `${mixedStr(A[0], A[1], d)} ${add ? '+' : MINUS} ${mixedStr(B[0], B[1], d)} = ${BOX}`,
    answer: mixedStr(rw, rn, d),
    wrong: shuffle([mixedStr(rw, rn, d * 2), mixedStr(rw + 1, rn, d), mixedStr(rw, Math.max(0, rn - 1) || rn + 1, d), mixedStr(Math.max(1, rw - 1), rn, d)]),
    hint: [t.h.addMixed, `${A[0]} ${add ? '+' : MINUS} ${B[0]} = ${rw}`, `${fr(A[1], d)} ${add ? '+' : MINUS} ${fr(B[1], d)} = ${fr(rn, d)}`, `${t.h.answer}: ${mixedStr(rw, rn, d)}`],
  })
}

function fracSum(c: Ctx, nums: number[], d: number, signs: ('+' | '-')[], prompt?: string): Problem {
  const { t } = c
  const r = nums.reduce((acc, x, i) => (i === 0 ? x : signs[i - 1] === '+' ? acc + x : acc - x), 0)
  const expr = nums.map((x, i) => (i === 0 ? '' : ` ${signs[i - 1] === '+' ? '+' : MINUS} `) + (x === d && i === 0 ? '1' : fr(x, d))).join('')
  const ans = r === d ? '1' : fr(r, d)
  return choice({
    prompt: prompt ?? t.q.solve,
    expr: prompt ? undefined : `${expr} = ${BOX}`,
    answer: ans,
    wrong: shuffle([fr(r, d * nums.length), fr(r + 1, d), fr(Math.max(1, r - 1), d), fr(nums.reduce((a, b) => a + b, 0), d), fr(r, d + 1)]).filter((x) => x !== ans),
    hint: [t.h.addFrac, ...(nums[0] === d ? [t.h.oneAsFrac(String(d))] : []), `${expr} = ${fr(r, d)}${r === d ? ' = 1' : ''}`],
  })
}

const fracadd: Topic['gen'] = (level, c) => {
  const d = pick([2, 3, 4, 5, 6, 7, 8, 9, 10, 100].slice(level === 1 ? 2 : 0, level >= 4 ? 10 : 9))
  const a = rand(1, d - 1)
  if (level === 1) return fracSum(c, [a, rand(1, Math.max(1, d - a))].map((x) => Math.min(x, d - 1)).slice(0, 2), d, ['+'])
  if (level === 2) {
    const dd = Math.max(d, 3)
    const x = rand(2, dd - 1)
    return fracSum(c, [x, rand(1, x - 1)], dd, ['-'])
  }
  if (level === 3) return fracSum(c, [d, a], d, ['-'])
  if (level === 4) {
    const dd = rand(5, 12)
    const x = rand(1, dd - 3)
    const y = rand(1, dd - 2 - x)
    const z = rand(1, dd - x - y)
    return fracSum(c, [x, y, z], dd, ['+', '+'])
  }
  const dd = pick([6, 8, 10, 12])
  const x = rand(1, dd - 2)
  const y = rand(1, dd - 1 - x)
  return fracSum(c, [x, y], dd, ['+'], c.t.word.pie(fr(x, dd), fr(y, dd)))
}

// ---------- decimals ----------

const decimals: Topic['gen'] = (level, c) => {
  const { t } = c
  if (level <= 2) {
    const den = level === 1 ? 10 : 100
    const num = rand(1, den - 1)
    const digits = level === 1 ? 1 : 2
    return choice({
      prompt: t.q.toDecimal,
      expr: `${fr(num, den)} = ${BOX}`,
      answer: c.dec(num / den, digits),
      wrong: shuffle([c.dec(num, 1), c.dec(num / (den * 10), digits + 1), c.dec(num / (den === 10 ? 100 : 10), den === 10 ? 2 : 1), c.dec(1 + num / den, digits)]),
      hint: [t.h.decimalMeaning(fr(num, den), c.dec(num / den, digits))],
    })
  }
  if (level === 3) {
    const a = rand(1, 99)
    const b = chance() ? Math.max(1, Math.floor(a / 10) * 10 + rand(0, 9)) : rand(1, 9) * 10
    const fa = (x: number) => (x % 10 === 0 && chance() ? c.dec(x / 100, 1) : c.dec(x / 100, 2))
    const sign = a < b ? '<' : a > b ? '>' : '='
    return compareProblem(c, fa(a), a, fa(b), b, [t.h.decimalCompare, `${c.dec(a / 100, 2)} ${sign} ${c.dec(b / 100, 2)}`])
  }
  const scale = level === 4 ? 10 : 100
  const digits = level === 4 ? 1 : 2
  const a = rand(scale + 1, scale * 20)
  const b = rand(1, a - 1)
  const add = chance()
  const r = add ? a + b : a - b
  const f = (x: number) => c.dec(x / scale, digits)
  return numeric({
    prompt: t.q.solve,
    expr: `${f(a)} ${add ? '+' : MINUS} ${f(b)} = ${BOX}`,
    answer: r,
    likely: [r + scale, r - scale, r + 1, r - 1, add ? a - b : a + b],
    fmt: f,
    hint: [t.h.decimalAlign, `${a} ${add ? '+' : MINUS} ${b} = ${r}`, `${f(a)} ${add ? '+' : MINUS} ${f(b)} = ${f(r)}`],
  })
}

const money4: Topic['gen'] = (level, c) => {
  const { t, money } = c
  const items = shuffle(t.word.items)
  const price = () => rand(5, 99) * 5 + pick([0, 100, 200])
  if (level === 1) {
    const [pa, pb] = [price(), price()]
    return numeric({ prompt: t.word.priceTotal(items[0], money(pa), items[1], money(pb)), answer: pa + pb, likely: [pa + pb + 100, pa + pb - 10], min: 1, fmt: money, hint: [t.h.decimalAlign, `${money(pa)} + ${money(pb)} = ${money(pa + pb)}`] })
  }
  if (level === 2) {
    const p = price()
    const paid = p < 1000 ? 1000 : 2000
    return numeric({ prompt: t.word.change(items[0], money(p), money(paid)), answer: paid - p, likely: [paid - p + 100, paid - p - 10, p], min: 1, fmt: money, hint: [t.h.decimalAlign, `${money(paid)} ${MINUS} ${money(p)} = ${money(paid - p)}`] })
  }
  if (level === 3) {
    const ps = [price(), price(), price()]
    const s = ps[0] + ps[1] + ps[2]
    return numeric({
      prompt: t.word.threeItems(items[0], money(ps[0]), items[1], money(ps[1]), items[2], money(ps[2])),
      answer: s,
      likely: [s + 100, s - 100, s + 10],
      min: 1,
      fmt: money,
      hint: [t.h.decimalAlign, `${ps.map(money).join(' + ')} = ${money(s)}`],
    })
  }
  return wordMulti(c, level === 5)
}

const seq4: Topic['gen'] = (level, c) => {
  const { n, t } = c
  if (level === 1) {
    const step = pick([1, 2, 5])
    return sequenceProblem(c, rand(0, 30), step, 5, false, (x) => c.dec(x / 10, 1))
  }
  if (level === 2) {
    const den = pick([10, 12, 20])
    return sequenceProblem(c, rand(1, 2), pick([1, 2]), 5, false, (x) => fr(x, den))
  }
  if (level === 3) return sequenceProblem(c, rand(10, 50) * 100, pick([250, 500, 1000, 1500, -250]), 5)
  if (level === 4) {
    const s1 = rand(1, 5)
    const d1 = pick([1, 2, 3])
    const s2 = rand(5, 9) * 10
    const d2 = -pick([5, 10])
    const items = Array.from({ length: 7 }, (_, i) => (i % 2 === 0 ? s1 + d1 * (i / 2) : s2 + d2 * ((i - 1) / 2)))
    const hide = 6
    const answer = items[hide]
    return numeric({
      prompt: t.q.sequence,
      expr: items.map((x, i) => (i === hide ? BOX : n(x))).join(listSep(items.map(n))),
      answer,
      likely: [items[5] + d2, answer + d1, items[4]],
      fmt: n,
      hint: [t.h.seqMerged, items.filter((_, i) => i % 2 === 0).map((x, i) => (i === 3 ? BOX : n(x))).join(', '), `${n(items[4])} + ${n(d1)} = ${n(answer)}`],
    })
  }
  return sequenceProblem(c, rand(1, 9), pick([2, 5, 10]), 5, true)
}

export const grade4: Topic[] = [
  { id: 'numbersM', icon: '🔢', gen: numbersM },
  { id: 'roundM', icon: '🎯', gen: roundM },
  { id: 'addsubM', icon: '🧮', gen: addsubM },
  { id: 'mul2', icon: '✖️', gen: mul2 },
  { id: 'divM', icon: '➗', gen: divM },
  { id: 'mixed', icon: '🥮', gen: mixed },
  { id: 'fracadd', icon: '🍰', gen: fracadd },
  { id: 'decimals', icon: '🔸', gen: decimals },
  { id: 'money4', icon: '💶', gen: money4 },
  { id: 'equations4', icon: '⚖️', gen: (level, c) => equation(c, level, true) },
  { id: 'seq4', icon: '🐾', gen: seq4 },
  { id: 'word4', icon: '📖', gen: (_level, c) => wordMulti(c, true) },
  { id: 'speed4', icon: '🚲', gen: speed4 },
  { id: 'area4', icon: '🟩', gen: area4 },
  { id: 'triangles4', icon: '🧭', gen: triangles4 },
  { id: 'charts4', icon: '📈', gen: charts4 },
]
grade4.push({ id: 'mix', icon: '🎲', gen: mixOf(grade4) })

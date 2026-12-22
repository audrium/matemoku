/** Problem builders shared by several grades. Every hint is computed from the actual numbers. */
import type { Ctx, Problem } from '../types'
import { BOX, MINUS, choice, digitsOf, numeric, options, pick, rand, shuffle, wrongNumbers } from '../util'

const pow10 = (k: number) => 10 ** k

/** Number with its place-value parts, e.g. 407 -> [400, 7]. */
export const placeParts = (x: number) =>
  digitsOf(x)
    .map((d, k) => d * pow10(k))
    .filter((p) => p > 0)
    .reverse()

// ---------- hints ----------

export function addHint(c: Ctx, a: number, b: number): string[] {
  const { n, t } = c
  const s = a + b
  const big = Math.max(a, b)
  const small = Math.min(a, b)
  if (small === 0) return [t.h.addZero]
  if (s <= 10) {
    const steps = Array.from({ length: small }, (_, i) => n(big + i + 1)).join(', ')
    return [t.h.countOn(n(big), steps)]
  }
  const round = roundHint(c, a, b, '+')
  if (round) return round
  if (big < 10) {
    const need = 10 - big
    return [
      `${t.h.fillTen}: ${n(big)} + ${n(need)} = 10`,
      `${t.h.leftToAdd}: ${n(small)} ${MINUS} ${n(need)} = ${n(small - need)}`,
      `10 + ${n(small - need)} = ${n(s)}`,
    ]
  }
  if (big < 100 && small < 10) {
    const ones = big % 10
    if (ones + small < 10) return [`${t.h.ones}: ${n(ones)} + ${n(small)} = ${n(ones + small)}`, `${n(big - ones)} + ${n(ones + small)} = ${n(s)}`]
    const need = 10 - ones
    return [
      `${t.h.fillTen}: ${n(big)} + ${n(need)} = ${n(big + need)}`,
      `${t.h.leftToAdd}: ${n(small)} ${MINUS} ${n(need)} = ${n(small - need)}`,
      `${n(big + need)} + ${n(small - need)} = ${n(s)}`,
    ]
  }
  if (s <= 100) {
    const ta = a - (a % 10)
    const tb = b - (b % 10)
    return [
      `${t.h.tens}: ${n(ta)} + ${n(tb)} = ${n(ta + tb)}`,
      `${t.h.ones}: ${n(a % 10)} + ${n(b % 10)} = ${n((a % 10) + (b % 10))}`,
      `${n(ta + tb)} + ${n((a % 10) + (b % 10))} = ${n(s)}`,
    ]
  }
  return columnAdd(c, a, b)
}

/** 800 + 200: drop the common zeros, compute small, add the zeros back. */
function roundHint(c: Ctx, a: number, b: number, op: string): string[] | undefined {
  const z = Math.min(trailingZeros(a), trailingZeros(b))
  if (z === 0 || b === 0) return undefined
  const u = pow10(z)
  if (Math.max(a, b) / u > 20) return undefined
  const r = op === '+' ? a + b : a - b
  return [`${c.n(a / u)} ${op} ${c.n(b / u)} = ${c.n(r / u)}`, c.t.h.addZeros(z), `${c.n(a)} ${op} ${c.n(b)} = ${c.n(r)}`]
}

function columnAdd(c: Ctx, a: number, b: number): string[] {
  const { n, t } = c
  const da = digitsOf(a)
  const db = digitsOf(b)
  const lines = [t.h.column]
  let carry = 0
  for (let k = 0; k < Math.max(da.length, db.length); k++) {
    const x = da[k] ?? 0
    const y = db[k] ?? 0
    const s = x + y + carry
    lines.push(`${t.places[k]}: ${x} + ${y}${carry ? ' + 1' : ''} = ${s}${s >= 10 ? ` → ${t.h.carry(s % 10)}` : ''}`)
    carry = s >= 10 ? 1 : 0
  }
  lines.push(`${t.h.answer}: ${n(a + b)}`)
  return lines
}

export function subHint(c: Ctx, a: number, b: number): string[] {
  const { n, t } = c
  const r = a - b
  const check = `${t.h.check}: ${n(b)} + ${n(r)} = ${n(a)} ✓`
  if (b === 0) return [t.h.subZero]
  if (a <= 10) {
    const steps = Array.from({ length: b }, (_, i) => n(a - i - 1)).join(', ')
    return [t.h.countBack(n(a), steps), check]
  }
  if (a < 100 && b < 10) {
    const ones = a % 10
    if (ones >= b) return [`${t.h.ones}: ${n(ones)} ${MINUS} ${n(b)} = ${n(ones - b)}`, `${n(a - ones)} + ${n(ones - b)} = ${n(r)}`, check]
    return [
      `${t.h.downToTen}: ${n(a)} ${MINUS} ${n(ones)} = ${n(a - ones)}`,
      `${t.h.leftToSub}: ${n(b)} ${MINUS} ${n(ones)} = ${n(b - ones)}`,
      `${n(a - ones)} ${MINUS} ${n(b - ones)} = ${n(r)}`,
      check,
    ]
  }
  const round = roundHint(c, a, b, MINUS)
  if (round) return [...round, check]
  if (a <= 100 && b % 10 === 0) return [`${t.h.subTens}: ${n(a)} ${MINUS} ${n(b)} = ${n(r)}`, check]
  if (a <= 100) {
    const tb = b - (b % 10)
    return [
      `${t.h.subTens}: ${n(a)} ${MINUS} ${n(tb)} = ${n(a - tb)}`,
      `${t.h.subOnes}: ${n(a - tb)} ${MINUS} ${n(b % 10)} = ${n(r)}`,
      check,
    ]
  }
  return [...columnSub(c, a, b), check]
}

function columnSub(c: Ctx, a: number, b: number): string[] {
  const { n, t } = c
  const da = digitsOf(a)
  const db = digitsOf(b)
  const lines = [t.h.column]
  let borrow = 0
  for (let k = 0; k < da.length; k++) {
    const top = da[k] - borrow
    const y = db[k] ?? 0
    if (k >= db.length && borrow === 0) break
    const need = top < y
    const shown = need ? top + 10 : top
    const notes = [borrow ? t.h.gaveOne : '', need ? t.h.borrow : ''].filter(Boolean).join(', ')
    lines.push(`${t.places[k]}: ${shown} ${MINUS} ${y} = ${shown - y}${notes ? ` (${notes})` : ''}`)
    borrow = need ? 1 : 0
  }
  lines.push(`${t.h.answer}: ${n(a - b)}`)
  return lines
}

export function mulHint(c: Ctx, a: number, b: number): string[] {
  const { n, t, mul } = c
  const p = a * b
  if (a === 0 || b === 0) return [t.h.mulZero]
  if (a === 1 || b === 1) return [t.h.mulOne]
  if (a <= 10 && b <= 10) {
    if (a === 10 || b === 10) return [t.h.mulTen, `${n(a)} ${mul} ${n(b)} = ${n(p)}`]
    const count = Math.min(a, b)
    const x = Math.max(a, b)
    if (count <= 5) return [`${n(count)} ${mul} ${n(x)} = ${Array(count).fill(n(x)).join(' + ')} = ${n(p)}`, t.h.swap]
    return [
      t.h.splitFive,
      `${n(x)} ${mul} ${n(count)} = ${n(x)} ${mul} 5 + ${n(x)} ${mul} ${n(count - 5)} = ${n(x * 5)} + ${n(x * (count - 5))} = ${n(p)}`,
    ]
  }
  // round factor: 30 · 4 -> 3 · 4 = 12, add one zero
  const za = trailingZeros(a)
  const zb = trailingZeros(b)
  if (za + zb > 0 && Math.min(a / pow10(za), b / pow10(zb)) <= 10) {
    const x = a / pow10(za)
    const y = b / pow10(zb)
    return [`${n(x)} ${mul} ${n(y)} = ${n(x * y)}`, t.h.addZeros(za + zb), `${n(a)} ${mul} ${n(b)} = ${n(p)}`]
  }
  const [big, small] = a >= b ? [a, b] : [b, a]
  if (small < 10) {
    const parts = placeParts(big)
    return [
      t.h.mulParts,
      `${n(big)} ${mul} ${n(small)} = ${parts.map((q) => `${n(q)} ${mul} ${n(small)}`).join(' + ')}`,
      `= ${parts.map((q) => n(q * small)).join(' + ')} = ${n(p)}`,
    ]
  }
  const parts = placeParts(small)
  return [
    t.h.mulParts,
    `${n(big)} ${mul} ${n(small)} = ${parts.map((q) => `${n(big)} ${mul} ${n(q)}`).join(' + ')}`,
    `= ${parts.map((q) => n(q * big)).join(' + ')} = ${n(p)}`,
  ]
}

const trailingZeros = (x: number) => {
  let z = 0
  while (x > 0 && x % 10 === 0) {
    x /= 10
    z++
  }
  return z
}

export function divHint(c: Ctx, a: number, d: number): string[] {
  const { n, t, mul, div } = c
  const q = a / d
  if (a === 0) return [t.h.divZero]
  if (d === 1) return [t.h.divOne]
  if (q <= 10) return [t.h.divAsMul(n(d), n(a)), `${n(d)} ${mul} ${n(q)} = ${n(a)}`, `${n(a)} ${div} ${n(d)} = ${n(q)}`]
  const za = trailingZeros(a)
  if (za > 0 && a / pow10(za) / d <= 10 && Number.isInteger(a / pow10(za) / d)) {
    const x = a / pow10(za)
    return [`${n(x)} ${div} ${n(d)} = ${n(x / d)}`, t.h.addZeros(za), `${n(a)} ${div} ${n(d)} = ${n(q)}`]
  }
  const parts = placeParts(q).map((p) => p * d)
  return [
    t.h.divParts,
    `${n(a)} = ${parts.map(n).join(' + ')}`,
    parts.map((p) => `${n(p)} ${div} ${n(d)} = ${n(p / d)}`).join(', '),
    `${parts.map((p) => n(p / d)).join(' + ')} = ${n(q)}`,
  ]
}

// ---------- problems ----------

export function addProblem(c: Ctx, a: number, b: number): Problem {
  const s = a + b
  return numeric({
    prompt: c.t.q.solve,
    expr: `${c.n(a)} + ${c.n(b)} = ${BOX}`,
    answer: s,
    likely: [s - 10, s + 10, s - 1, s + 1, Math.abs(a - b)],
    fmt: (x) => c.n(x),
    hint: addHint(c, a, b),
  })
}

export function subProblem(c: Ctx, a: number, b: number): Problem {
  const r = a - b
  return numeric({
    prompt: c.t.q.solve,
    expr: `${c.n(a)} ${MINUS} ${c.n(b)} = ${BOX}`,
    answer: r,
    likely: [r + 10, r - 10, r + 1, r - 1, a + b],
    fmt: (x) => c.n(x),
    hint: subHint(c, a, b),
  })
}

export function mulProblem(c: Ctx, a: number, b: number): Problem {
  const p = a * b
  return numeric({
    prompt: c.t.q.solve,
    expr: `${c.n(a)} ${c.mul} ${c.n(b)} = ${BOX}`,
    answer: p,
    likely: [p + a, p - a, p + b, p - b, a + b],
    fmt: (x) => c.n(x),
    hint: mulHint(c, a, b),
  })
}

export function divProblem(c: Ctx, a: number, d: number): Problem {
  const q = a / d
  return numeric({
    prompt: c.t.q.solve,
    expr: `${c.n(a)} ${c.div} ${c.n(d)} = ${BOX}`,
    answer: q,
    likely: [q + 1, q - 1, q + 10, q - 10, a - d],
    fmt: (x) => c.n(x),
    hint: divHint(c, a, d),
  })
}

/** Unknown in a +, −, ·, : equality. `slot` 0/1 = operand, 2 = result. */
export function missingProblem(c: Ctx, op: '+' | '-' | '*' | ':', x: number, y: number, slot: 0 | 1 | 2, letter?: string): Problem {
  const { n, t } = c
  const z = op === '+' ? x + y : op === '-' ? x - y : op === '*' ? x * y : x / y
  const sym = { '+': '+', '-': MINUS, '*': c.mul, ':': c.div }[op]
  const vals = [x, y, z]
  const unknown = letter ?? BOX
  const show = vals.map((v, i) => (i === slot ? unknown : n(v)))
  const answer = vals[slot]
  // inverse operation that isolates the unknown
  let inverse: string
  if (slot === 2) inverse = `${n(x)} ${sym} ${n(y)} = ${n(z)}`
  else if (op === '+') inverse = `${unknown} = ${n(z)} ${MINUS} ${n(vals[1 - slot])} = ${n(answer)}`
  else if (op === '*') inverse = `${unknown} = ${n(z)} ${c.div} ${n(vals[1 - slot])} = ${n(answer)}`
  else if (slot === 0) inverse = `${unknown} = ${n(z)} ${op === '-' ? '+' : c.mul} ${n(y)} = ${n(answer)}`
  else inverse = `${unknown} = ${n(x)} ${op === '-' ? MINUS : c.div} ${n(z)} = ${n(answer)}`
  const tip =
    slot === 2 ? t.h.justSolve : op === '+' ? t.h.invAdd : op === '*' ? t.h.invMul : slot === 0 ? (op === '-' ? t.h.invSubMinuend : t.h.invDivDividend) : op === '-' ? t.h.invSubSubtrahend : t.h.invDivDivisor
  const checkVals = vals.map(n)
  return numeric({
    prompt: letter ? t.q.equation : t.q.missing,
    expr: `${show[0]} ${sym} ${show[1]} = ${show[2]}`,
    answer,
    likely: [x + y, Math.abs(x - y), answer + 1, answer - 1, answer + 10],
    fmt: (v) => n(v),
    hint: [tip, inverse, `${t.h.check}: ${checkVals[0]} ${sym} ${checkVals[1]} = ${checkVals[2]} ✓`],
  })
}

export function compareProblem(c: Ctx, left: string, lv: number, right: string, rv: number, hintLines: string[] = []): Problem {
  const { t, n } = c
  const sign = lv < rv ? '<' : lv > rv ? '>' : '='
  // expressions are explained by their values, plain numbers/fractions by how they are written
  const L = /[+−·×]/.test(left) ? n(lv) : left
  const R = /[+−·×]/.test(right) ? n(rv) : right
  const relation = lv === rv ? t.h.equal(L, R) : lv > rv ? t.h.greater(L, R) : t.h.greater(R, L)
  return options({
    prompt: t.q.compare,
    expr: `${left} ${BOX} ${right}`,
    options: ['<', '=', '>'],
    answer: ['<', '=', '>'].indexOf(sign),
    hint: [...hintLines, relation, `${left} ${sign} ${right}`, t.h.beak],
  })
}

/** Arithmetic sequence with one hidden member. */
/** Numbers containing a comma (LT decimals, EN thousands) are listed with ';' to stay unambiguous. */
export const listSep = (items: string[]) => (items.some((s) => s.includes(',')) ? '; ' : ', ')

export function sequenceProblem(c: Ctx, start: number, step: number, len = 5, ratio = false, fmt: (x: number) => string = c.n): Problem {
  const { t } = c
  const n = fmt
  const items = Array.from({ length: len }, (_, i) => (ratio ? start * step ** i : start + step * i))
  const hide = rand(1, len - 1)
  const answer = items[hide]
  const known = hide === 1 ? [items[2], items[3]] : [items[0], items[1]]
  const rule = ratio
    ? t.h.seqRatio(n(known[1]), n(known[0]), c.n(step))
    : t.h.seqStep(`${n(known[1])} ${MINUS} ${n(known[0])} = ${n(Math.abs(step))}`, step > 0)
  const prev = items[hide - 1]
  const op = ratio ? `${n(prev)} ${c.mul} ${c.n(step)}` : `${n(prev)} ${step > 0 ? '+' : MINUS} ${n(Math.abs(step))}`
  return numeric({
    prompt: t.q.sequence,
    expr: items.map((x, i) => (i === hide ? BOX : n(x))).join(listSep(items.map(n))),
    answer,
    likely: ratio ? [answer + step, prev + step] : [answer + step, answer - 1, answer + 1, prev - step],
    fmt: (x) => n(x),
    hint: [rule, `${op} = ${n(answer)}`],
  })
}

/** Expression with order of operations. Returns value and the step-by-step evaluation. */
export function orderProblem(c: Ctx, bigger: boolean): Problem {
  const { n, t, mul, div } = c
  const m = bigger ? 5 : 1
  const forms: (() => { expr: string; steps: string[]; value: number; naive?: number })[] = [
    () => {
      const a = rand(20, 60) * m
      const b = rand(10, 30) * m
      const cc = rand(5, 20) * m
      return { expr: `${n(a)} + ${n(b)} ${MINUS} ${n(cc)}`, steps: [`${n(a)} + ${n(b)} = ${n(a + b)}`, `${n(a + b)} ${MINUS} ${n(cc)} = ${n(a + b - cc)}`], value: a + b - cc }
    },
    () => {
      const b = rand(10, 30) * m
      const cc = rand(5, 20) * m
      const a = b + cc + rand(5, 40) * m
      return { expr: `${n(a)} ${MINUS} (${n(b)} + ${n(cc)})`, steps: [`${n(b)} + ${n(cc)} = ${n(b + cc)}`, `${n(a)} ${MINUS} ${n(b + cc)} = ${n(a - b - cc)}`], value: a - b - cc, naive: a - b + cc }
    },
    () => {
      const a = rand(2, 30) * m
      const b = rand(2, 9)
      const cc = rand(2, 9)
      return { expr: `${n(a)} + ${n(b)} ${mul} ${n(cc)}`, steps: [`${n(b)} ${mul} ${n(cc)} = ${n(b * cc)}`, `${n(a)} + ${n(b * cc)} = ${n(a + b * cc)}`], value: a + b * cc, naive: (a + b) * cc }
    },
    () => {
      const a = rand(2, 9)
      const b = rand(2, 9) * m
      const cc = rand(1, a * b - 1)
      return { expr: `${n(a)} ${mul} ${n(b)} ${MINUS} ${n(cc)}`, steps: [`${n(a)} ${mul} ${n(b)} = ${n(a * b)}`, `${n(a * b)} ${MINUS} ${n(cc)} = ${n(a * b - cc)}`], value: a * b - cc }
    },
    () => {
      const a = rand(2, 12)
      const b = rand(2, 12)
      const cc = rand(2, bigger ? 9 : 5)
      return { expr: `(${n(a)} + ${n(b)}) ${mul} ${n(cc)}`, steps: [`${n(a)} + ${n(b)} = ${n(a + b)}`, `${n(a + b)} ${mul} ${n(cc)} = ${n((a + b) * cc)}`], value: (a + b) * cc, naive: a + b * cc }
    },
    () => {
      const d = rand(2, 9)
      const q = rand(2, 10)
      const b = rand(3, 40) * m
      return { expr: `${n(d * q)} ${div} ${n(d)} + ${n(b)}`, steps: [`${n(d * q)} ${div} ${n(d)} = ${n(q)}`, `${n(q)} + ${n(b)} = ${n(q + b)}`], value: q + b }
    },
  ]
  const f = pick(forms)()
  return numeric({
    prompt: t.q.solve,
    expr: `${f.expr} = ${BOX}`,
    answer: f.value,
    likely: f.naive !== undefined ? [f.naive] : [],
    fmt: (x) => n(x),
    hint: [t.h.order, ...f.steps],
  })
}

export function roundProblem(c: Ctx, x: number, place: 1 | 2 | 3 | 4 | 5): Problem {
  const { n, t } = c
  const unit = pow10(place)
  const down = Math.floor(x / unit) * unit
  const up = down + unit
  const decider = Math.floor(x / pow10(place - 1)) % 10
  const answer = decider >= 5 ? up : down
  return choice({
    prompt: t.q.round(t.placeGen[place]),
    expr: `${n(x)} ≈ ${BOX}`,
    answer: n(answer),
    wrong: shuffle([answer === up ? down : up, answer + unit, Math.max(0, answer - unit * 2), Math.floor(x / pow10(place - 1)) * pow10(place - 1)])
      .filter((v) => v !== answer)
      .map((v) => n(v)),
    hint: [t.h.roundLook(t.placeGen[place - 1], String(decider)), decider >= 5 ? t.h.roundUp : t.h.roundDown, `${n(x)} ≈ ${n(answer)}`],
  })
}

/** Which digit stands at a place, e.g. tens of 472 -> 7. */
export function digitAtProblem(c: Ctx, x: number, place: number): Problem {
  const { n, t } = c
  const ds = digitsOf(x)
  const answer = ds[place]
  const others = ds.filter((_, i) => i !== place)
  const parts = placeParts(x)
  return choice({
    prompt: t.q.digitAt(n(x), t.placeGen[place]),
    answer: String(answer),
    wrong: shuffle([...others, (answer + 1) % 10, (answer + 9) % 10]).map(String),
    hint: [t.h.places, `${n(x)} = ${parts.map(n).join(' + ')}`, t.h.digitIs(t.placeGen[place], String(answer))],
  })
}

/** Expanded form 400 + 50 + 6 = □ */
export function expandedProblem(c: Ctx, x: number): Problem {
  const { n, t } = c
  const parts = placeParts(x)
  return numeric({
    prompt: t.q.solve,
    expr: `${parts.map(n).join(' + ')} = ${BOX}`,
    answer: x,
    likely: wrongNumbers(x, [Number(String(x).split('').reverse().join('')), x * 10, Math.floor(x / 10)]),
    fmt: (v) => n(v),
    hint: [t.h.places, `${parts.map(n).join(' + ')} = ${n(x)}`],
  })
}

/** Pick the largest (or smallest) of four numbers. */
export function extremeProblem(c: Ctx, nums: number[], largest: boolean): Problem {
  const { n, t } = c
  const sorted = [...nums].sort((a, b) => a - b)
  const answer = largest ? sorted[sorted.length - 1] : sorted[0]
  return choice({
    prompt: largest ? t.q.largest : t.q.smallest,
    answer: n(answer),
    wrong: nums.filter((v) => v !== answer).map((v) => n(v)),
    hint: [t.h.compareDigits, t.h.ordered(sorted.map((v) => n(v)).join(' < '))],
  })
}

/** Unique random integers. */
export function distinct(count: number, gen: () => number): number[] {
  const s = new Set<number>()
  let guard = 0
  while (s.size < count && guard++ < 200) s.add(gen())
  return [...s]
}

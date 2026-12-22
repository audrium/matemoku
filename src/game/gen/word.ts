/** Word problems and the mixed-practice generator. */
import type { Ctx, Gen, Problem, Topic } from '../types'
import { MINUS, numeric, pick, rand } from '../util'

export function mixOf(topics: Topic[]): Gen {
  const pool = [...topics]
  return (level, c) => pick(pool).gen(level, c)
}

const plan = (c: Ctx, ...lines: string[]) => [c.t.h.wordPlan, ...lines]

export function wordAddSub(c: Ctx, max: number, allowDiff: boolean): Problem {
  const { t, n } = c
  const kind = pick(allowDiff ? (['add', 'sub', 'diff'] as const) : (['add', 'sub'] as const))
  if (kind === 'add') {
    const a = rand(1, max - 1)
    const b = rand(1, max - a)
    return numeric({ prompt: pick(t.word.add)(a, b), answer: a + b, likely: [Math.abs(a - b)], fmt: n, hint: plan(c, `${n(a)} + ${n(b)} = ${n(a + b)}`) })
  }
  const a = rand(3, max)
  const b = rand(1, a - 1)
  const prompt = kind === 'sub' ? pick(t.word.sub)(a, b) : pick(t.word.diff)(a, b)
  return numeric({ prompt, answer: a - b, likely: [a + b], fmt: n, hint: plan(c, `${n(a)} ${MINUS} ${n(b)} = ${n(a - b)}`) })
}

export function wordMulDiv(c: Ctx, maxFactor: number): Problem {
  const { t, n, mul, div } = c
  const g = rand(2, Math.min(9, maxFactor))
  const e = rand(2, maxFactor)
  const kind = pick(['mul', 'share', 'groups', 'times'] as const)
  if (kind === 'mul')
    return numeric({ prompt: pick(t.word.mul)(g, e), answer: g * e, likely: [g + e, g * e + e], fmt: n, hint: plan(c, `${n(g)} ${mul} ${n(e)} = ${n(g * e)}`) })
  if (kind === 'share')
    return numeric({ prompt: pick(t.word.share)(g * e, g), answer: e, likely: [g, g * e - g], fmt: n, hint: plan(c, `${n(g * e)} ${div} ${n(g)} = ${n(e)}`) })
  if (kind === 'groups')
    return numeric({ prompt: pick(t.word.groups)(g * e, e), answer: g, likely: [e, g * e - e], fmt: n, hint: plan(c, `${n(g * e)} ${div} ${n(e)} = ${n(g)}`) })
  const k = rand(2, 5)
  return numeric({ prompt: pick(t.word.times)(e, k), answer: e * k, likely: [e + k], fmt: n, hint: plan(c, `${n(e)} ${mul} ${n(k)} = ${n(e * k)}`) })
}

/** Two- and three-step problems for grades 3-4. `big` scales the numbers. */
export function wordMulti(c: Ctx, big: boolean): Problem {
  const { t, n, mul, money } = c
  const kind = pick(big ? (['bus', 'buy', 'tickets', 'farm'] as const) : (['bus', 'buy', 'tickets', 'mul'] as const))
  if (kind === 'mul') return wordMulDiv(c, 10)
  if (kind === 'bus') {
    const a = rand(big ? 20 : 10, big ? 60 : 40)
    const out = rand(2, a - 2)
    const inn = rand(1, 20)
    return numeric({
      prompt: t.word.bus(a, out, inn),
      answer: a - out + inn,
      likely: [a + out - inn, a - out - inn, a + out + inn],
      fmt: n,
      hint: plan(c, `${n(a)} ${MINUS} ${n(out)} = ${n(a - out)}`, `${n(a - out)} + ${n(inn)} = ${n(a - out + inn)}`),
    })
  }
  if (kind === 'buy') {
    const k = rand(2, big ? 12 : 9)
    const price = big ? rand(3, 40) * 10 : rand(2, 19) * 5
    return numeric({
      prompt: t.word.buy(k, money(price)),
      answer: k * price,
      likely: [k * price + price, k * price - price, k + price],
      min: 1,
      fmt: money,
      hint: plan(c, `${n(k)} ${mul} ${money(price)} = ${money(k * price)}`),
    })
  }
  if (kind === 'tickets') {
    const k = rand(2, 5)
    const price = rand(3, big ? 12 : 8) * 100
    const paid = Math.ceil((k * price + 1) / 1000) * 1000 + (big ? pick([0, 1000]) : 0)
    return numeric({
      prompt: t.word.tickets(k, money(price), money(paid)),
      answer: paid - k * price,
      likely: [paid - price, k * price, paid - k * price + price],
      min: 1,
      fmt: money,
      hint: plan(c, `${n(k)} ${mul} ${money(price)} = ${money(k * price)}`, `${money(paid)} ${MINUS} ${money(k * price)} = ${money(paid - k * price)}`),
    })
  }
  const hens = rand(12, 90)
  const ducks = rand(5, 40)
  const cows = rand(3, 15)
  return numeric({
    prompt: t.word.farm(hens, ducks, cows),
    answer: hens + ducks,
    likely: [hens + ducks + cows, hens + cows],
    fmt: n,
    hint: [t.h.wordIgnore, `${n(hens)} + ${n(ducks)} = ${n(hens + ducks)}`],
  })
}

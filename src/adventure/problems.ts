/** Problems for the adventure obstacles: the grade's mixed practice plus two 3D-only types (order, collect). */
import { generate, makeCtx } from '../game/curriculum'
import type { Ctx, GradeNo, Lang, Problem } from '../game/types'
import { MINUS, chance, pick, rand, shuffle } from '../game/util'
import { levelFor, modeOf, type Area } from './areas'

/** items you can carry in a collect obstacle (answers are 2..MAX_ITEMS - 2) */
export const MAX_ITEMS = 12

export function problemFor(grade: GradeNo, area: Area, i: number, lang: Lang): Problem {
  const level = levelFor(area, i)
  const mode = modeOf(area.kinds[i])
  const c = makeCtx(lang)
  if (area.kinds[i] === 'order') return orderProblem(grade, level, c)
  if (mode === 'collect') return collectProblem(grade, level, c, area.item)
  // stones and arches show short text labels; panels (popup, boss) can show pictures
  const ground = mode === 'pads' || mode === 'fork'
  const ok = (q: Problem) => !ground || (!q.visual && !q.pictures && q.choices.every((x) => x.length <= 9))
  let p = generate(grade, 'mix', level, lang)
  for (let k = 0; k < 60 && !ok(p); k++) p = generate(grade, 'mix', level, lang)
  return p
}

/** biggest number per grade for easy (levels 1-2) and harder levels */
const RANGE: Record<GradeNo, [number, number]> = { 1: [10, 20], 2: [100, 1000], 3: [1000, 10000], 4: [100000, 1000000] }

/** four numbers on the magic stones: step on the smallest (or the largest) one.
 *  One step only: stepping on all four in order was too fiddly for young kids (owner feedback). */
export function orderProblem(grade: GradeNo, level: number, c: Ctx): Problem {
  const max = RANGE[grade][level <= 2 ? 0 : 1]
  // higher levels: numbers close together (same leading digits) so place value matters
  const width = level >= 4 ? Math.max(9, Math.round(max / 10)) : max
  const lo = rand(level >= 4 ? Math.round(max / 10) : grade === 1 ? 0 : 1, max - width)
  const set = new Set<number>()
  while (set.size < 4) set.add(rand(lo, lo + width))
  const nums = shuffle([...set])
  const smallest = level <= 1 || chance()
  const sorted = [...nums].sort((a, b) => a - b)
  return {
    prompt: smallest ? c.t.adv.orderMin : c.t.adv.orderMax,
    choices: nums.map(c.n),
    answer: nums.indexOf(smallest ? sorted[0] : sorted[3]),
    hint: [c.t.adv.orderHint, sorted.map(c.n).join(' < '), smallest ? c.t.adv.orderMinIs(c.n(sorted[0])) : c.t.adv.orderMaxIs(c.n(sorted[3]))],
  }
}

/** an exercise whose answer (2..10) is the number of items to bring; choice i = carrying i items */
export function collectProblem(grade: GradeNo, level: number, c: Ctx, item: string): Problem {
  const n = rand(level <= 1 ? 2 : 3, MAX_ITEMS - 2)
  let expr: string
  let hint: string[]
  if (grade === 1) {
    if (level <= 2 || chance(0.4)) {
      const a = rand(1, n - 1)
      expr = `${a} + ${n - a} = □`
      hint = [`${a} + ${n - a} = ${n}`]
    } else {
      const b = rand(1, level >= 4 ? 10 : 6)
      expr = `${n + b} ${MINUS} ${b} = □`
      hint = [`${n + b} ${MINUS} ${b} = ${n}`]
    }
  } else {
    // division via the multiplication fact: grade 2 small tables, then bigger tables and round numbers
    const b = grade === 2 ? rand(2, level <= 2 ? 5 : 10) : rand(level <= 2 ? 3 : 6, 9)
    const scale = grade === 4 ? pick([10, 100]) : grade === 3 && level >= 4 ? 10 : 1
    const total = n * b * scale
    const by = b * scale
    expr = `${c.n(total)} ${c.div} ${c.n(by)} = □`
    hint = [`${c.n(by)} ${c.mul} ${n} = ${c.n(total)}`, `${c.n(total)} ${c.div} ${c.n(by)} = ${n}`]
  }
  return {
    prompt: c.t.adv.collect(item),
    expr,
    choices: Array.from({ length: MAX_ITEMS + 1 }, (_, i) => String(i)),
    answer: n,
    hint: [...hint, c.t.adv.collectNeed(n, item)],
  }
}

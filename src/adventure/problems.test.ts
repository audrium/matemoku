import { describe, expect, it } from 'vitest'
import { makeCtx } from '../game/curriculum'
import type { GradeNo } from '../game/types'
import { AREAS, modeOf } from './areas'
import { MAX_ITEMS, collectProblem, orderProblem, problemFor } from './problems'

const GRADES: GradeNo[] = [1, 2, 3, 4]

describe.each(['lt', 'en'] as const)('adventure problems (%s)', (lang) => {
  const c = makeCtx(lang)
  // EN groups thousands with commas, LT with spaces (and uses a decimal comma)
  const num = (s: string) => Number(s.replace(/[\s\u00a0\u202f]/g, '').replace(lang === 'en' ? /,/g : ',', lang === 'en' ? '' : '.'))

  it('magic stones: 4 distinct short numbers, the answer is the smallest or the largest', () => {
    for (const g of GRADES)
      for (let level = 1; level <= 5; level++)
        for (let k = 0; k < 60; k++) {
          const p = orderProblem(g, level, c)
          const vals = p.choices.map(num)
          expect(new Set(vals).size).toBe(4)
          p.choices.forEach((x) => expect(x.length).toBeLessThanOrEqual(9))
          const want = p.prompt === c.t.adv.orderMin ? Math.min(...vals) : Math.max(...vals)
          expect([c.t.adv.orderMin, c.t.adv.orderMax]).toContain(p.prompt)
          expect(vals[p.answer]).toBe(want)
        }
  })

  it('collect: the answer is a small count and the exercise is right', () => {
    for (const g of GRADES)
      for (let level = 1; level <= 5; level++)
        for (let k = 0; k < 60; k++) {
          const p = collectProblem(g, level, c, '🍄')
          expect(p.answer).toBeGreaterThanOrEqual(2)
          expect(p.answer).toBeLessThanOrEqual(MAX_ITEMS - 2)
          expect(p.choices[p.answer]).toBe(String(p.answer))
          const m = p.expr!.match(/^(.+?) ([+−:÷]) (.+?) = □$/)!
          const [a, b] = [num(m[1]), num(m[3])]
          const v = m[2] === '+' ? a + b : m[2] === '−' ? a - b : a / b
          expect(v, p.expr).toBe(p.answer)
        }
  })

  it('stones and arches only get short text answers', () => {
    for (const area of AREAS)
      for (const g of GRADES)
        area.kinds.forEach((k, i) => {
          if (modeOf(k) !== 'pads' && modeOf(k) !== 'fork') return
          for (let n = 0; n < 15; n++) {
            const p = problemFor(g, area, i, lang)
            expect(p.visual).toBeUndefined()
            expect(p.pictures).toBeUndefined()
            p.choices.forEach((x) => expect(x.length, x).toBeLessThanOrEqual(9))
          }
        })
  })
})

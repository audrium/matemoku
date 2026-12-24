import { describe, expect, it } from 'vitest'
import { GRADES, LEVELS, generate } from './curriculum'
import { MAX_HEARTS, TARGET, answer, next, start, stars } from './session'
import type { GradeNo, Lang, Problem } from './types'
import { lt, plural } from '../i18n/lt'
import { en } from '../i18n/en'

const BAD = /undefined|NaN|Infinity|\[object|function|=>/

describe('generators', () => {
  for (const grade of [1, 2, 3, 4] as GradeNo[]) {
    for (const topic of GRADES[grade]) {
      it(`grade ${grade} / ${topic.id} produces valid problems`, () => {
        for (const lang of ['lt', 'en'] as Lang[]) {
          for (let level = 1; level <= LEVELS; level++) {
            for (let i = 0; i < 150; i++) {
              const p: Problem = generate(grade, topic.id, level, lang)
              const where = `${grade}/${topic.id}/L${level} ${lang}: ${p.prompt} ${p.expr ?? ''} [${p.choices.join(' | ')}]`
              expect(p.choices.length, where).toBeGreaterThanOrEqual(2)
              expect(new Set(p.choices).size, where).toBe(p.choices.length)
              expect(p.answer, where).toBeGreaterThanOrEqual(0)
              expect(p.answer, where).toBeLessThan(p.choices.length)
              expect(p.hint.length, where).toBeGreaterThan(0)
              const text = [p.prompt, p.expr ?? '', ...p.choices, ...p.hint].join(' ')
              expect(text, where).not.toMatch(BAD)
              // negative numbers are not in grade 1-4 curriculum
              for (const ch of p.choices) expect(ch, where).not.toMatch(/^[-−]/)
              if (p.pictures) expect(p.pictures.length, where).toBe(p.choices.length)
              // visuals are plain data: NaN would serialize to null
              expect(JSON.stringify({ v: p.visual, p: p.pictures }), where).not.toMatch(/null|NaN/)
              if (!['<', '=', '>'].includes(p.choices[0]) && p.choices.length < 3 && p.choices[0] !== lt.even && p.choices[0] !== en.even)
                throw new Error(`too few choices: ${where}`)
            }
          }
        }
      })
    }
  }

  it('computes the right answer for arithmetic expressions', () => {
    // evaluate plain "a op b = □" expressions and compare with the marked choice
    const ops: Record<string, (a: number, b: number) => number> = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b }
    const num = (s: string) => Number(s.replace(/,/g, ''))
    let checked = 0
    for (const grade of [1, 2, 3, 4] as GradeNo[])
      for (const topic of GRADES[grade])
        for (let level = 1; level <= LEVELS; level++)
          for (let i = 0; i < 50; i++) {
            const p = generate(grade, topic.id, level, 'en')
            const m = p.expr?.match(/^([\d,]+) ([+−×÷]) ([\d,]+) = □$/)
            if (!m || p.choices[p.answer].includes('R')) continue
            expect(num(p.choices[p.answer]), p.expr).toBe(ops[m[2]](num(m[1]), num(m[3])))
            checked++
          }
    expect(checked).toBeGreaterThan(500)
  })
})

describe('measurement and data visuals match the answer', () => {
  const each = (grade: GradeNo, topic: string, f: (p: Problem) => void) => {
    for (let level = 1; level <= LEVELS; level++) for (let i = 0; i < 200; i++) f(generate(grade, topic, level, 'en'))
  }

  it('clock readings', () => {
    let checked = 0
    for (const [g, id] of [[1, 'clock1'], [2, 'clock2']] as const)
      each(g, id, (p) => {
        if (p.visual?.kind !== 'clock' || p.prompt !== en.time.whatTime) return
        const v = p.visual
        const want = p.choices[p.answer].includes(':') ? `${v.h}:${String(v.m).padStart(2, '0')}` : en.time.hours(v.h)
        expect(p.choices[p.answer]).toBe(want)
        checked++
      })
    expect(checked).toBeGreaterThan(200)
  })

  it('picture clocks: the right picture shows the asked hour', () => {
    each(1, 'clock1', (p) => {
      if (!p.pictures || p.expr) return
      const v = p.pictures[p.answer]
      expect(p.prompt).toBe(en.time.whichClock(en.time.hours(v.kind === 'clock' ? v.h : -1)))
    })
  })

  it('ruler length = pencil end - start', () => {
    each(1, 'length1', (p) => {
      if (p.visual?.kind !== 'ruler') return
      expect(p.choices[p.answer]).toBe(`${(p.visual.to - p.visual.from) / 10} cm`)
    })
  })

  it('bar and picture chart readings', () => {
    let checked = 0
    for (const [g, id] of [[1, 'charts1'], [2, 'charts2'], [3, 'charts3']] as const)
      each(g, id, (p) => {
        const v = p.visual
        const m = p.prompt.match(/How many children chose (\S+)\?$/u)
        if (v?.kind !== 'chart' || !m) return
        expect(Number(p.choices[p.answer])).toBe(v.values[v.labels.indexOf(m[1])])
        if (v.type === 'picto') expect(v.values.every((x) => x % v.step === 0)).toBe(true)
        checked++
      })
    expect(checked).toBeGreaterThan(300)
  })
})

describe('session', () => {
  const p: Problem = { prompt: '', choices: ['1', '2'], answer: 0, hint: ['h'] }

  it('takes a heart for a wrong answer and fails at zero', () => {
    let s = start(p)
    for (let i = 0; i < MAX_HEARTS - 1; i++) {
      s = answer(s, 1)
      expect(s.phase).toBe('wrong')
      s = next(s, p)
    }
    s = answer(s, 1)
    expect(s.hearts).toBe(0)
    expect(s.phase).toBe('failed')
  })

  it('gives a heart back after 3 first-try answers in a row, max 5', () => {
    let s = answer(start(p), 1)
    s = answer(s, 0) // after hint: does not count towards the streak
    expect(s.hearts).toBe(MAX_HEARTS - 1)
    for (let i = 0; i < 3; i++) s = answer(next(s, p), 0)
    expect(s.hearts).toBe(MAX_HEARTS)
    expect(s.gainedHeart).toBe(true)
    for (let i = 0; i < 3; i++) s = answer(next(s, p), 0)
    expect(s.hearts).toBe(MAX_HEARTS)
    expect(s.gainedHeart).toBe(false)
  })

  it('finishes after TARGET correct answers and grades stars by mistakes', () => {
    let s = start(p)
    for (let i = 0; i < TARGET; i++) s = answer(next(s, p), 0)
    expect(s.phase).toBe('done')
    expect([stars(0), stars(2), stars(3)]).toEqual([3, 2, 1])
  })

  it('ignores repeated clicks on the same wrong choice', () => {
    const s = answer(start(p), 1)
    expect(answer(s, 1)).toBe(s)
  })
})

describe('lithuanian plural', () => {
  const f = ['obuolys', 'obuoliai', 'obuolių'] as const
  it.each([
    [1, 'obuolys'],
    [2, 'obuoliai'],
    [9, 'obuoliai'],
    [10, 'obuolių'],
    [11, 'obuolių'],
    [15, 'obuolių'],
    [21, 'obuolys'],
    [22, 'obuoliai'],
    [30, 'obuolių'],
    [111, 'obuolių'],
  ])('%i -> %s', (n, form) => expect(plural(n, f)).toBe(form))
})

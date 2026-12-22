import { messages } from '../i18n'
import { grade1 } from './gen/grade1'
import { grade2 } from './gen/grade2'
import { grade3 } from './gen/grade3'
import { grade4 } from './gen/grade4'
import type { Ctx, GradeNo, Lang, Problem, Topic } from './types'

export const GRADES: Record<GradeNo, Topic[]> = { 1: grade1, 2: grade2, 3: grade3, 4: grade4 }
export const LEVELS = 5

export const findTopic = (grade: GradeNo, id: string) => GRADES[grade].find((t) => t.id === id)

export function makeCtx(lang: Lang): Ctx {
  const t = messages[lang]
  const nf = new Map<number, Intl.NumberFormat>()
  const dec = (x: number, digits?: number) => {
    const key = digits ?? -1
    if (!nf.has(key))
      nf.set(key, new Intl.NumberFormat(t.locale, digits === undefined ? { maximumFractionDigits: 3 } : { minimumFractionDigits: digits, maximumFractionDigits: digits }))
    return nf.get(key)!.format(x)
  }
  const n = (x: number) => dec(x)
  const money = (cents: number) => {
    if (cents < 100) return lang === 'lt' ? `${cents} ct` : `${cents}c`
    const v = dec(cents / 100, cents % 100 === 0 ? 0 : 2)
    return lang === 'lt' ? `${v} €` : `€${v}`
  }
  return { lang, t, n, dec: (x: number, digits: number) => dec(x, digits), money, mul: lang === 'lt' ? '·' : '×', div: lang === 'lt' ? ':' : '÷' }
}

export function generate(grade: GradeNo, topicId: string, level: number, lang: Lang, avoid?: Problem): Problem {
  const topic = findTopic(grade, topicId)
  if (!topic) throw new Error(`Unknown topic ${grade}/${topicId}`)
  const c = makeCtx(lang)
  // avoid showing the same exercise twice in a row
  for (let i = 0; i < 5; i++) {
    const p = topic.gen(level, c)
    if (!avoid || p.expr !== avoid.expr || p.prompt !== avoid.prompt) return p
  }
  return topic.gen(level, c)
}

import type { Problem, Visual } from './types'

export const BOX = '□'
export const MINUS = '−'

export const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min
export const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]
export const chance = (p = 0.5) => Math.random() < p

export function shuffle<T>(a: readonly T[]): T[] {
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}

/** Three plausible wrong numeric answers: given likely mistakes first, then near misses. */
export function wrongNumbers(answer: number, likely: number[] = [], min = 0): number[] {
  const steps = answer >= 1000 ? [1000, 100, 10, 1] : answer >= 100 ? [10, 100, 1, 20] : answer >= 10 ? [1, 10, 2, 5] : [1, 2, 3, 4]
  const near = steps.flatMap((s) => [answer + s, answer - s])
  const out: number[] = []
  for (const x of [...shuffle(likely), ...shuffle(near.slice(0, 4)), ...shuffle(near.slice(4)), answer + 7, answer + 11]) {
    if (out.length === 3) break
    if (Number.isInteger(x) && x >= min && x !== answer && !out.includes(x)) out.push(x)
  }
  return out
}

interface Base {
  prompt: string
  expr?: string
  visual?: Visual
  hint: string[]
}

/** Shuffled multiple choice from string answers; duplicates are dropped. */
export function choice(o: Base & { answer: string; wrong: string[] }): Problem {
  const wrong = [...new Set(o.wrong.filter((w) => w !== o.answer))].slice(0, 3)
  const choices = shuffle([o.answer, ...wrong])
  return { prompt: o.prompt, expr: o.expr, visual: o.visual, hint: o.hint, choices, answer: choices.indexOf(o.answer) }
}

/** Multiple choice where options keep their order (e.g. <, =, >). */
export function options(o: Base & { options: string[]; answer: number }): Problem {
  return { prompt: o.prompt, expr: o.expr, visual: o.visual, hint: o.hint, choices: o.options, answer: o.answer }
}

/** Numeric multiple choice; `fmt` renders the integer value (e.g. cents -> euros). */
export function numeric(
  o: Base & { answer: number; likely?: number[]; fmt: (x: number) => string; min?: number },
): Problem {
  return choice({ ...o, answer: o.fmt(o.answer), wrong: wrongNumbers(o.answer, o.likely, o.min).map((x) => o.fmt(x)) })
}

/** Multiple choice with picture answers; `label`s must be unique (they identify the choices). */
export function pictureChoice(o: Base & { answer: { label: string; v: Visual }; wrong: { label: string; v: Visual }[] }): Problem {
  const seen = new Set([o.answer.label])
  const wrong = o.wrong.filter((w) => !seen.has(w.label) && seen.add(w.label)).slice(0, 3)
  const all = shuffle([o.answer, ...wrong])
  return { prompt: o.prompt, expr: o.expr, visual: o.visual, hint: o.hint, choices: all.map((x) => x.label), pictures: all.map((x) => x.v), answer: all.indexOf(o.answer) }
}

export const digitsOf = (x: number) => String(x).split('').reverse().map(Number)

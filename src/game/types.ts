import type { Messages } from '../i18n/lt'

export type Lang = 'lt' | 'en'
export type GradeNo = 1 | 2 | 3 | 4

export type Visual =
  /** emoji objects; `crossed` last ones are struck out (subtraction); `group` breaks rows (multiplication) */
  | { kind: 'objects'; emoji: string; count: number; crossed?: number; group?: number }
  /** base-ten blocks */
  | { kind: 'blocks'; hundreds: number; tens: number; ones: number }
  /** `wholes` full shapes followed by one shape with `num` of `den` parts filled */
  | { kind: 'fraction'; num: number; den: number; wholes?: number; shape?: 'pie' | 'bar' }
  /** euro coins and notes, values in cents */
  | { kind: 'coins'; values: number[] }

export interface Problem {
  prompt: string
  /** big expression; '□' marks the unknown, 'a/b' renders as a stacked fraction */
  expr?: string
  visual?: Visual
  choices: string[]
  answer: number
  /** coach explanation, one step per line */
  hint: string[]
}

/** Everything a generator needs to produce a localized problem. */
export interface Ctx {
  lang: Lang
  t: Messages
  /** locale number format (safe to pass to .map) */
  n: (x: number) => string
  /** locale number with fixed decimal places */
  dec: (x: number, digits: number) => string
  money: (cents: number) => string
  mul: string
  div: string
}

export type Gen = (level: number, c: Ctx) => Problem

export interface Topic {
  id: string
  icon: string
  gen: Gen
}

import type { Messages } from '../i18n/lt'

export type Lang = 'lt' | 'en'
export type GradeNo = 1 | 2 | 3 | 4

export type Visual =
  /** emoji objects; `crossed` last ones are struck out (subtraction); `group` breaks rows (multiplication);
   *  `items` overrides `emoji` per object (mixed objects, e.g. balls of different colours) */
  | { kind: 'objects'; emoji: string; count: number; crossed?: number; group?: number; items?: string[] }
  /** base-ten blocks */
  | { kind: 'blocks'; hundreds: number; tens: number; ones: number }
  /** `wholes` full shapes followed by one shape with `num` of `den` parts filled */
  | { kind: 'fraction'; num: number; den: number; wholes?: number; shape?: 'pie' | 'bar' }
  /** euro coins and notes, values in cents */
  | { kind: 'coins'; values: number[] }
  /** analog clock; `h` 0..23 is drawn modulo 12 */
  | { kind: 'clock'; h: number; m: number }
  /** pencil lying on a ruler from `from` to `to` (millimetres); ruler is `max` cm long; `mm` draws millimetre ticks */
  | { kind: 'ruler'; from: number; to: number; max: number; mm?: boolean }
  /** balance scale; `tilt` -1 = left pan down, 1 = right pan down */
  | { kind: 'balance'; left: Weight[]; right: Weight[]; tilt: -1 | 0 | 1 }
  /** thermometer 0..`max` °C */
  | { kind: 'thermo'; value: number; max: number }
  /** data chart; `step` = axis tick (bar/line) or value of one symbol (picto); pie uses values as equal parts */
  | { kind: 'chart'; type: 'bar' | 'picto' | 'line' | 'pie'; labels: string[]; values: number[]; step: number }
  /** vector drawing (shapes, angles, solids, grids) in a `w` x `h` coordinate box */
  | { kind: 'geo'; w: number; h: number; items: GeoItem[] }

/** emoji object or a weight with a label like "2 kg" */
export type Weight = { e: string } | { w: string }

/** fill styles of geo shapes (CSS classes) */
export type Paint = 'a' | 'b' | 'c' | 'd' | 'soft'

export type GeoItem =
  | { t: 'path'; d: string; fill?: Paint; dash?: boolean; thin?: boolean; arrow?: 'end' | 'both' }
  | { t: 'dot'; x: number; y: number }
  | { t: 'text'; x: number; y: number; s: string; size?: number }
  /** squared grid; `fill` = filled cell indexes (row-major from top-left); `axes` labels columns A.. and rows 1..
   *  from the bottom ('cells') or grid lines 0.. from the bottom-left corner ('points') */
  | { t: 'grid'; x: number; y: number; cols: number; rows: number; cell: number; fill?: number[]; axes?: 'cells' | 'points' }

export interface Problem {
  prompt: string
  /** big expression; '□' marks the unknown, 'a/b' renders as a stacked fraction */
  expr?: string
  visual?: Visual
  choices: string[]
  /** picture answers: when set, choice i is drawn as pictures[i] and choices[i] is only its accessible label */
  pictures?: Visual[]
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

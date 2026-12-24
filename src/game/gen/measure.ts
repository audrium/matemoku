/** Measurement topics: length1, mass1 (grade 1), measure2 (grade 2), perimeter3 (grade 3), speed4, area4 (grade 4). */
import type { Ctx, Gen, Problem, Weight } from '../types'
import { BOX, MINUS, chance, numeric, options, pick, rand, shuffle } from '../util'
import { compareProblem } from './shared'
import { cubesPicture, fit, geo, gridPicture, irregular, poly, polyomino, sideLabels, type Pt } from './draw'

/** "12 cm" */
export const qty = (c: Ctx, x: number, unit: string) => `${c.n(x)} ${unit}`
const withUnit = (c: Ctx, unit: string) => (x: number) => qty(c, x, unit)

type UnitKey = keyof Ctx['t']['units']

/** fixed unit options: a fact like "A pencil is about 15 □ long" and the unit that fits */
function unitProblem(c: Ctx, facts: readonly (readonly [string, UnitKey])[], keys: UnitKey[]): Problem {
  const [text, unit] = pick(facts.filter(([, u]) => keys.includes(u)))
  return options({ prompt: `${text}. ${c.t.measure.whichUnit}`, options: keys.map((k) => c.t.units[k]), answer: keys.indexOf(unit), hint: [c.t.measure.unitHint[unit]] })
}

type Tpl = (a: string, b: string) => string

/** one-step word problem with a unit: add, take away or compare */
function unitWord(c: Ctx, max: number, unit: string, T: { add: Tpl[]; sub: Tpl[]; diff: Tpl[] }): Problem {
  const f = withUnit(c, unit)
  const kind = pick(['add', 'sub', 'diff'] as const)
  if (kind === 'add') {
    const a = rand(2, max - 2)
    const b = rand(1, max - a)
    return numeric({ prompt: pick(T.add)(f(a), f(b)), answer: a + b, likely: [Math.abs(a - b), a + b + 1, a + b - 1], fmt: f, hint: [c.t.h.wordPlan, `${f(a)} + ${f(b)} = ${f(a + b)}`] })
  }
  const a = rand(4, max)
  const b = rand(1, a - 1)
  return numeric({ prompt: pick(T[kind])(f(a), f(b)), answer: a - b, likely: [a + b, a - b + 1, a - b - 1], min: 1, fmt: f, hint: [c.t.h.wordPlan, `${f(a)} ${MINUS} ${f(b)} = ${f(a - b)}`] })
}

// ---------- grade 1 ----------

function ruler(c: Ctx, maxLen: number, fromZero: boolean): Problem {
  const M = c.t.measure
  const len = rand(2, maxLen)
  const a = fromZero ? 0 : rand(1, 15 - len)
  const b = a + len
  return numeric({
    prompt: M.rulerLen,
    visual: { kind: 'ruler', from: a * 10, to: b * 10, max: 15 },
    answer: len,
    likely: fromZero ? [len + 1, len - 1, len + 2] : [b, len + 1, len - 1, a],
    min: 1,
    fmt: withUnit(c, c.t.units.cm),
    hint: fromZero ? [M.hRuler0(String(b))] : [M.hRuler(String(a), String(b)), `${b} ${MINUS} ${a} = ${len}`],
  })
}

export const length1: Gen = (level, c) => {
  const U = c.t.units
  if (level === 1) return ruler(c, 12, true)
  if (level === 2) return ruler(c, 10, false)
  if (level === 3) return unitProblem(c, c.t.measure.facts, ['cm', 'm', 'kg'])
  if (level === 4) return unitWord(c, 20, pick([U.cm, U.m]), c.t.measure.lenWord)
  return chance() ? ruler(c, 12, false) : unitWord(c, 50, pick([U.cm, U.m]), c.t.measure.lenWord)
}

const LIGHT_TO_HEAVY = ['🪶', '🍓', '🍎', '🍍', '🍉']

function heavier(c: Ctx): Problem {
  const M = c.t.measure
  const [i, j] = shuffle([0, 1, 2, 3, 4]).slice(0, 2).sort((x, y) => x - y)
  const light = LIGHT_TO_HEAVY[i]
  const heavy = LIGHT_TO_HEAVY[j]
  const heavyLeft = chance()
  const askHeavy = chance()
  const left = heavyLeft ? heavy : light
  const right = heavyLeft ? light : heavy
  const opts = [left, right, M.equal]
  return options({
    prompt: askHeavy ? M.whichHeavier : M.whichLighter,
    visual: { kind: 'balance', left: [{ e: left }], right: [{ e: right }], tilt: heavyLeft ? -1 : 1 },
    options: opts,
    answer: opts.indexOf(askHeavy ? heavy : light),
    hint: [M.hTilt, M.hHeavier(heavy, light)],
  })
}

/** split `total` kg into 1-3 weights of 1, 2, 5, 10 kg */
function weights(total: number): number[] {
  const out: number[] = []
  let left = total
  for (const w of [10, 5, 2, 1])
    while (left >= w && out.length < 3) {
      out.push(w)
      left -= w
    }
  return left === 0 ? out : weights(total - left)
}

function balanceWeights(c: Ctx, max: number): Problem {
  const M = c.t.measure
  const kg = c.t.units.kg
  const e = pick(['🍉', '🎃', '🍍', '🥔', '🧀'])
  let ws = weights(rand(2, max))
  while (ws.length < 2) ws = weights(rand(3, max))
  const total = ws.reduce((a, b) => a + b, 0)
  return numeric({
    prompt: M.howHeavy(e),
    visual: { kind: 'balance', left: [{ e }], right: ws.map((w): Weight => ({ w: qty(c, w, kg) })), tilt: 0 },
    answer: total,
    likely: [ws.length, total + 1, total - 1, Math.max(...ws)],
    min: 1,
    fmt: withUnit(c, kg),
    hint: [M.hBalanced, `${e} = ${ws.map((w) => qty(c, w, kg)).join(' + ')} = ${qty(c, total, kg)}`],
  })
}

function balanceBoth(c: Ctx, max: number): Problem {
  const M = c.t.measure
  const kg = c.t.units.kg
  const e = pick(['🍉', '🎃', '🍍', '🐱', '🎒'])
  const W = rand(4, max)
  const a = rand(1, Math.min(5, W - 2))
  const r = W - a
  return numeric({
    prompt: M.howHeavy(e),
    visual: { kind: 'balance', left: [{ e }, { w: qty(c, a, kg) }], right: weights(W).map((w): Weight => ({ w: qty(c, w, kg) })), tilt: 0 },
    answer: r,
    likely: [W, W + a, r + 1, r - 1],
    min: 1,
    fmt: withUnit(c, kg),
    hint: [M.hBalanced, `${e} + ${qty(c, a, kg)} = ${qty(c, W, kg)}`, `${e} = ${W} ${MINUS} ${a} = ${qty(c, r, kg)}`],
  })
}

export const mass1: Gen = (level, c) => {
  if (level === 1) return heavier(c)
  if (level === 2) return balanceWeights(c, 10)
  if (level === 3) return balanceBoth(c, 10)
  if (level === 4) return unitWord(c, 20, c.t.units.kg, c.t.measure.massWord)
  return chance() ? balanceBoth(c, 20) : unitWord(c, 20, c.t.units.kg, c.t.measure.massWord)
}

// ---------- grade 2 ----------

const cmmm = (c: Ctx) => (x: number) => (x % 10 ? `${Math.floor(x / 10)} ${c.t.units.cm} ${x % 10} ${c.t.units.mm}` : qty(c, x / 10, c.t.units.cm))

function rulerMm(c: Ctx): Problem {
  const { units: U, measure: M } = c.t
  let x = rand(15, 120)
  if (x % 10 === 0) x += rand(1, 9)
  const cm = Math.floor(x / 10)
  const mm = x % 10
  const fmt = chance() ? withUnit(c, U.mm) : cmmm(c)
  return numeric({
    prompt: M.rulerLen,
    visual: { kind: 'ruler', from: 0, to: x, max: 13, mm: true },
    answer: x,
    likely: [x + 10, x - 10, x + 1, x - 1, mm * 10 + cm],
    min: 1,
    fmt,
    hint: [M.hMm, `${cm} ${U.cm} ${mm} ${U.mm} = ${cm * 10} ${U.mm} + ${mm} ${U.mm} = ${x} ${U.mm}`],
  })
}

function thermo(c: Ctx): Problem {
  const M = c.t.measure
  const v = rand(2, 38)
  const lo = v - (v % 10)
  return numeric({
    prompt: M.thermo,
    visual: { kind: 'thermo', value: v, max: 40 },
    answer: v,
    likely: [v + 1, v - 1, v + 2, v + 10, v - 10],
    fmt: withUnit(c, '°C'),
    hint: [M.hThermo, lo ? `${lo} + ${v - lo} = ${v} °C` : `${v} °C`],
  })
}

type Conv = [from: UnitKey, to: UnitKey, factor: number]
const CONV2: Conv[] = [['m', 'cm', 100], ['km', 'm', 1000], ['cm', 'mm', 10], ['kg', 'g', 1000], ['t', 'kg', 1000], ['l', 'ml', 1000]]

function convertUnits(c: Ctx, table: Conv[]): Problem {
  const { t, n, mul, div } = c
  const U = t.units
  const [a, b, f] = pick(table)
  const k = rand(2, 9)
  const rule = `1 ${U[a]} = ${n(f)} ${U[b]}`
  if (chance(0.65))
    return numeric({ prompt: t.q.missing, expr: `${k} ${U[a]} = ${BOX} ${U[b]}`, answer: k * f, likely: [(k * f) / 10, k * f * 10, k + f], fmt: n, hint: [rule, `${k} ${mul} ${n(f)} = ${n(k * f)}`] })
  return numeric({ prompt: t.q.missing, expr: `${n(k * f)} ${U[b]} = ${BOX} ${U[a]}`, answer: k, likely: [k * 10, k + 1, k - 1], fmt: n, hint: [rule, `${n(k * f)} ${div} ${n(f)} = ${k}`] })
}

function compareUnits(c: Ctx): Problem {
  const { n } = c
  const U = c.t.units
  const [a, b, f] = pick(CONV2)
  const k = rand(1, 5)
  const big = k * f
  const other = big + pick([-1, 0, 1]) * pick([f / 10, f / 5, f / 2])
  const left = `${k} ${U[a]}`
  const right = `${n(other)} ${U[b]}`
  const p = compareProblem(c, left, big, right, other, [`${left} = ${n(big)} ${U[b]}`])
  return chance() ? p : swapCompare(p)
}

/** same comparison with sides swapped (so the bigger unit is not always on the left) */
function swapCompare(p: Problem): Problem {
  const [l, r] = p.expr!.split(` ${BOX} `)
  const flip = ['>', '=', '<']
  return { ...p, expr: `${r} ${BOX} ${l}`, answer: 2 - p.answer, hint: p.hint.map((h) => (h === `${l} ${p.choices[p.answer]} ${r}` ? `${r} ${flip[p.answer]} ${l}` : h)) }
}

function restWord(c: Ctx): Problem {
  const { t, n } = c
  const U = t.units
  const kind = rand(0, 2)
  const whole = kind === 1 ? 100 : 1000
  const a = kind === 1 ? rand(1, 9) * 10 : rand(1, 9) * 100
  const unit = [U.ml, U.cm, U.g][kind]
  return numeric({
    prompt: t.measure.rest[kind](n(a)),
    answer: whole - a,
    likely: [whole + a, a, whole - a + (kind === 1 ? 10 : 100)],
    min: 1,
    fmt: withUnit(c, unit),
    hint: [`1 ${[U.l, U.m, U.kg][kind]} = ${n(whole)} ${unit}`, `${n(whole)} ${MINUS} ${n(a)} = ${n(whole - a)}`],
  })
}

const GROUPS2: UnitKey[][] = [['mm', 'cm', 'm', 'km'], ['g', 'kg', 't'], ['ml', 'l', 'm']]

export const measure2: Gen = (level, c) => {
  if (level === 1) return rulerMm(c)
  if (level === 2) return thermo(c)
  if (level === 3) return unitProblem(c, c.t.measure.facts2, pick(GROUPS2))
  if (level === 4) return convertUnits(c, CONV2)
  return chance() ? compareUnits(c) : restWord(c)
}

// ---------- grade 3: dm, perimeter ----------

const CONV3: Conv[] = [['dm', 'cm', 10], ['m', 'dm', 10], ['m', 'cm', 100], ['cm', 'mm', 10]]

function compound(c: Ctx): Problem {
  const { t, n, mul } = c
  const U = t.units
  const [a, b] = pick([['m', 'dm'], ['dm', 'cm'], ['cm', 'mm']] as const)
  const x = rand(2, 9)
  const y = rand(1, 9)
  const total = 10 * x + y
  const rule = `1 ${U[a]} = 10 ${U[b]}`
  if (chance(0.6))
    return numeric({ prompt: t.q.missing, expr: `${x} ${U[a]} ${y} ${U[b]} = ${BOX} ${U[b]}`, answer: total, likely: [x + y, 100 * x + y, 10 * y + x], fmt: n, hint: [rule, `${x} ${mul} 10 + ${y} = ${total}`] })
  return numeric({ prompt: t.q.missing, expr: `${total} ${U[b]} = ${x} ${U[a]} ${BOX} ${U[b]}`, answer: y, likely: [x, total, y + 1], fmt: n, hint: [rule, `${total} = ${10 * x} + ${y}`, `${10 * x} ${U[b]} = ${x} ${U[a]}`] })
}

/** irregular polygon whose side labels match the drawing (in whole cm) */
function labelledPolygon(sides: number, w: number, h: number): { pts: Pt[]; lens: number[] } {
  for (;;) {
    const pts = irregular(sides, w / 2, h / 2, Math.min(w, h) * 0.34)
    const px = pts.map((p, i) => Math.hypot(pts[(i + 1) % sides][0] - p[0], pts[(i + 1) % sides][1] - p[1]))
    const k = Math.max(...px) / rand(8, 14)
    const lens = px.map((d) => Math.round(d / k))
    if (lens.every((l) => l >= 2)) return { pts, lens }
  }
}

function perimeterPoly(c: Ctx): Problem {
  const { t, n } = c
  const cm = t.units.cm
  const { pts, lens } = labelledPolygon(rand(3, 5), 240, 170)
  const sum = lens.reduce((a, b) => a + b, 0)
  return numeric({
    prompt: t.measure.perimeter,
    visual: geo(240, 170, [poly(pts, 'soft'), ...sideLabels(pts, lens.map((l) => qty(c, l, cm)))]),
    answer: sum,
    likely: [sum - lens[0], sum + lens[1], sum + 1],
    fmt: withUnit(c, cm),
    hint: [t.measure.hPerimeter, `${lens.map(n).join(' + ')} = ${qty(c, sum, cm)}`],
  })
}

/** rectangle a x b drawn to scale with labelled bottom and right side */
export function rectPicture(c: Ctx, a: number, b: number, unit: string, square = false) {
  const pts = fit([[0, 0], [a, 0], [a, b], [0, b]], 240, 160, 40)
  return geo(240, 160, [poly(pts, 'soft'), ...sideLabels(pts, [undefined, qty(c, b, unit), square ? undefined : qty(c, a, unit), undefined])])
}

function perimeterRect(c: Ctx): Problem {
  const { t, mul } = c
  const cm = t.units.cm
  const M = t.measure
  if (chance(0.3)) {
    const a = rand(2, 15)
    return numeric({ prompt: M.perimeterSquare, visual: rectPicture(c, a, a, cm, true), answer: 4 * a, likely: [2 * a, a * a, 4 * a + 4], fmt: withUnit(c, cm), hint: [M.hSquare, `P = 4 ${mul} ${a} = ${qty(c, 4 * a, cm)}`] })
  }
  const a = rand(4, 15)
  const b = rand(2, a - 1)
  const P = 2 * (a + b)
  return numeric({ prompt: M.perimeterRect, visual: rectPicture(c, a, b, cm), answer: P, likely: [a + b, a * b, 2 * a + b], fmt: withUnit(c, cm), hint: [M.hRect, `P = ${a} + ${b} + ${a} + ${b} = ${qty(c, P, cm)}`] })
}

function perimeterInverse(c: Ctx): Problem {
  const { t, div } = c
  const M = t.measure
  const f = rand(0, 2)
  if (f === 0) {
    const a = rand(2, 15)
    const P = 4 * a
    return numeric({ prompt: M.squareSide(qty(c, P, t.units.cm)), answer: a, likely: [P / 2, a + 4, P - 4], fmt: withUnit(c, t.units.cm), hint: [M.hSquare, `${P} ${div} 4 = ${a}`] })
  }
  const a = rand(4, 20)
  const b = rand(2, a - 1)
  const P = 2 * (a + b)
  if (f === 1)
    return numeric({ prompt: M.rectWidth(qty(c, P, t.units.cm), qty(c, a, t.units.cm)), answer: b, likely: [P - a, P / 2, P - 2 * a], fmt: withUnit(c, t.units.cm), hint: [M.hRect, `${P} ${div} 2 = ${P / 2}`, `${P / 2} ${MINUS} ${a} = ${b}`] })
  return numeric({ prompt: M.fence(qty(c, a, t.units.m), qty(c, b, t.units.m)), answer: P, likely: [a + b, a * b, P + a], fmt: withUnit(c, t.units.m), hint: [M.hRect, `P = ${a} + ${b} + ${a} + ${b} = ${qty(c, P, t.units.m)}`] })
}

export const perimeter3: Gen = (level, c) => {
  if (level === 1) return convertUnits(c, CONV3)
  if (level === 2) return compound(c)
  if (level === 3) return perimeterPoly(c)
  if (level === 4) return perimeterRect(c)
  return perimeterInverse(c)
}

// ---------- grade 4: speed ----------

const SPEEDS = { walk: [3, 6], bike: [10, 25], car: [50, 90] } as const
type Mover = keyof typeof SPEEDS

function speedBasic(c: Ctx, ask: 'dist' | 'speed' | 'time'): Problem {
  const { t, mul, div } = c
  const S = t.speed
  const U = t.units
  const who = pick(Object.keys(SPEEDS) as Mover[])
  const [lo, hi] = SPEEDS[who]
  const v = who === 'car' ? rand(lo / 5, hi / 5) * 5 : rand(lo, hi)
  const h = rand(2, who === 'walk' ? 5 : 4)
  const s = v * h
  const km = withUnit(c, U.km)
  if (ask === 'dist') return numeric({ prompt: S.dist[who](qty(c, v, U.kmh), qty(c, h, U.h)), answer: s, likely: [v + h, s + v, s - v], fmt: km, hint: [S.hDist, `${v} ${mul} ${h} = ${qty(c, s, U.km)}`] })
  if (ask === 'speed') return numeric({ prompt: S.speed[who](qty(c, s, U.km), qty(c, h, U.h)), answer: v, likely: [s - h, v + 5, v * 2], fmt: withUnit(c, U.kmh), hint: [S.hSpeed, `${s} ${div} ${h} = ${qty(c, v, U.kmh)}`] })
  return numeric({ prompt: S.time[who](qty(c, s, U.km), qty(c, v, U.kmh)), answer: h, likely: [h + 1, h - 1, h * 2], min: 1, fmt: withUnit(c, U.h), hint: [S.hTime, `${s} ${div} ${v} = ${qty(c, h, U.h)}`] })
}

function speedUnits(c: Ctx): Problem {
  const { t, n, mul } = c
  const S = t.speed
  const U = t.units
  const m = withUnit(c, U.m)
  const f = rand(0, 2)
  if (f === 0) {
    const v = rand(2, 6)
    const min = rand(2, 6) * 5
    return numeric({ prompt: S.snail(qty(c, v, U.mmin), qty(c, min, U.min)), answer: v * min, likely: [v + min, v * min + v, v * 60], fmt: m, hint: [S.hDist, `${v} ${mul} ${min} = ${qty(c, v * min, U.m)}`] })
  }
  const v = rand(3, 9)
  if (f === 1) {
    const s = rand(2, 6) * 5
    return numeric({ prompt: S.runner(qty(c, v, U.ms), qty(c, s, U.s)), answer: v * s, likely: [v + s, v * s + v, v * s - v], fmt: m, hint: [S.hDist, `${v} ${mul} ${s} = ${qty(c, v * s, U.m)}`] })
  }
  return numeric({ prompt: S.runnerMin(qty(c, v, U.ms)), answer: 60 * v, likely: [v, 100 * v, 60 + v], fmt: m, hint: [S.hMinIs60, `${v} ${mul} 60 = ${n(60 * v)} ${U.m}`] })
}

function speedTwoStep(c: Ctx): Problem {
  const { t, mul, div } = c
  const S = t.speed
  const U = t.units
  if (chance()) {
    const [v1, v2] = [rand(12, 18) * 5, rand(10, 16) * 5]
    const [t1, t2] = [rand(1, 3), rand(1, 3)]
    const s = v1 * t1 + v2 * t2
    return numeric({
      prompt: S.train(qty(c, t1, U.h), qty(c, v1, U.kmh), qty(c, t2, U.h), qty(c, v2, U.kmh)),
      answer: s,
      likely: [v1 + v2, (v1 + v2) * (t1 + t2), v1 * t1],
      fmt: withUnit(c, U.km),
      hint: [S.hDist, `${v1} ${mul} ${t1} = ${v1 * t1}`, `${v2} ${mul} ${t2} = ${v2 * t2}`, `${v1 * t1} + ${v2 * t2} = ${qty(c, s, U.km)}`],
    })
  }
  const vc = rand(10, 18) * 5
  const vb = rand(10, 20)
  const [tc, tb] = [rand(2, 3), rand(2, 4)]
  return numeric({
    prompt: S.faster(qty(c, vc * tc, U.km), qty(c, tc, U.h), qty(c, vb * tb, U.km), qty(c, tb, U.h)),
    answer: vc - vb,
    likely: [vc * tc - vb * tb, vc + vb, vc],
    min: 1,
    fmt: withUnit(c, U.kmh),
    hint: [S.hSpeed, `${vc * tc} ${div} ${tc} = ${vc}`, `${vb * tb} ${div} ${tb} = ${vb}`, `${vc} ${MINUS} ${vb} = ${qty(c, vc - vb, U.kmh)}`],
  })
}

export const speed4: Gen = (level, c) => {
  if (level === 1) return speedBasic(c, 'dist')
  if (level === 2) return speedBasic(c, 'speed')
  if (level === 3) return speedBasic(c, 'time')
  if (level === 4) return speedUnits(c)
  return speedTwoStep(c)
}

// ---------- grade 4: area and volume ----------

function cellArea(c: Ctx): Problem {
  const M = c.t.measure
  const k = rand(5, 16)
  const cells = chance(0.3) ? rectCells(rand(2, 5), rand(2, 4), 8) : polyomino(k, 8, 6)
  const S = cells.length
  return numeric({ prompt: M.cellsArea, visual: gridPicture(8, 6, cells), answer: S, likely: [S + 1, S - 1, S + 2], min: 1, fmt: withUnit(c, c.t.units.cm2), hint: [M.hCells(String(S))] })
}

const rectCells = (w: number, h: number, cols: number) => Array.from({ length: w * h }, (_, i) => (1 + Math.floor(i / w)) * cols + 1 + (i % w))

function rectArea(c: Ctx): Problem {
  const { t, mul } = c
  const M = t.measure
  const big = chance(0.3)
  const unit = big ? t.units.m : t.units.cm
  const unit2 = big ? t.units.m2 : t.units.cm2
  if (chance(0.25)) {
    const a = rand(2, 12)
    return numeric({ prompt: M.areaSquare, visual: rectPicture(c, a, a, unit, true), answer: a * a, likely: [4 * a, 2 * a, a * a + a], fmt: withUnit(c, unit2), hint: [M.hSquareArea, `S = ${a} ${mul} ${a} = ${qty(c, a * a, unit2)}`] })
  }
  const a = rand(3, 12)
  const b = rand(2, Math.min(9, a - 1))
  return numeric({ prompt: M.areaRect, visual: rectPicture(c, a, b, unit), answer: a * b, likely: [2 * (a + b), a + b, a * b + a], fmt: withUnit(c, unit2), hint: [M.hRectArea, `S = ${a} ${mul} ${b} = ${qty(c, a * b, unit2)}`] })
}

function compositeArea(c: Ctx): Problem {
  const { t, mul } = c
  const M = t.measure
  const cm = t.units.cm
  const W = rand(6, 12)
  const H = rand(5, 10)
  const w = rand(2, W - 3)
  const h = rand(2, H - 3)
  // L shape: the top-right w x h corner is cut away
  const pts = fit([[0, 0], [W - w, 0], [W - w, h], [W, h], [W, H], [0, H]], 260, 190, 42)
  const labels = [qty(c, W - w, cm), undefined, undefined, qty(c, H - h, cm), qty(c, W, cm), qty(c, H, cm)]
  const a1 = (W - w) * H
  const a2 = w * (H - h)
  const S = a1 + a2
  return numeric({
    prompt: M.areaShape,
    visual: geo(260, 190, [poly(pts, 'soft'), ...sideLabels(pts, labels)]),
    answer: S,
    likely: [W * H, 2 * (W + H), a1, S + w * h],
    fmt: withUnit(c, t.units.cm2),
    hint: [M.hSplit, `${W - w} ${mul} ${H} = ${a1}`, `${W} ${MINUS} ${W - w} = ${w}`, `${w} ${mul} ${H - h} = ${a2}`, `${a1} + ${a2} = ${qty(c, S, t.units.cm2)}`],
  })
}

function areaInverse(c: Ctx): Problem {
  const { t, mul, div } = c
  const M = t.measure
  const U = t.units
  const f = rand(0, 3)
  if (f === 0) return unitProblem(c, M.facts4, ['cm2', 'm2', 'cm3', 'm3'])
  if (f === 1) {
    const a = rand(2, 10)
    return numeric({ prompt: M.squareSideFromArea(qty(c, a * a, U.cm2)), answer: a, likely: [(a * a) / 2, (a * a) / 4, a + 1], fmt: withUnit(c, U.cm), hint: [M.hSquareArea, `${a} ${mul} ${a} = ${a * a}`] })
  }
  const a = rand(3, 12)
  const b = rand(2, 9)
  return numeric({ prompt: M.rectSide(qty(c, a * b, U.cm2), qty(c, a, U.cm)), answer: b, likely: [a * b - a, b + 1, b - 1], fmt: withUnit(c, U.cm), hint: [M.hRectArea, `${a * b} ${div} ${a} = ${b}`] })
}

function volume(c: Ctx): Problem {
  const { t, mul } = c
  const [a, b, h] = [rand(2, 4), rand(2, 3), rand(1, 3)]
  const ab = a * b
  const V = ab * h
  return numeric({
    prompt: t.measure.volume,
    visual: cubesPicture(a, b, h),
    answer: V,
    likely: [a * h + b * h + ab, ab, a + b + h, V + ab],
    fmt: withUnit(c, t.units.cm3),
    hint: [t.measure.hLayer(`${a} ${mul} ${b} = ${ab}`), t.measure.hLayers(String(h)), `${ab} ${mul} ${h} = ${qty(c, V, t.units.cm3)}`],
  })
}

export const area4: Gen = (level, c) => {
  if (level === 1) return cellArea(c)
  if (level === 2) return rectArea(c)
  if (level === 3) return compositeArea(c)
  if (level === 4) return areaInverse(c)
  return volume(c)
}

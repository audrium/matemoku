/** Geometry topics: shapes1 (grade 1), shapes2 (grade 2), angles3 (grade 3), triangles4 (grade 4). */
import type { Ctx, GeoItem, Gen, Problem, Visual } from '../types'
import { chance, choice, numeric, options, pick, pictureChoice, rand, shuffle } from '../util'
import {
  PAINTS,
  SHAPES,
  anglePicture,
  clearlyIrregular,
  ellipse,
  geo,
  gridPicture,
  irregular,
  line,
  lineItems,
  linePicture,
  mirrorCells,
  poly,
  polar,
  polyomino,
  regular,
  rightMark,
  shapeItem,
  shapePicture,
  sideLabels,
  solidPicture,
  symmetryPicture,
  triangleFromAngles,
  triangleFromSides,
  type LineKind,
  type Pt,
  type Shape,
  type Solid,
} from './draw'

// ---------- grade 1 ----------

/** a square is also a rectangle and a cube is also a cuboid: never offer both, so exactly one answer is right */
const PAIRS = ['rectangle|square', 'square|rectangle', 'cuboid|cube', 'cube|cuboid']
const othersThan = <T extends string>(all: readonly T[], s: T) => all.filter((x) => x !== s && !PAIRS.includes(`${s}|${x}`))

function pickShape(c: Ctx): Problem {
  const G = c.t.geo
  const s = pick(SHAPES)
  if (chance(0.6))
    return pictureChoice({
      prompt: G.whichShape(G.shapes[s]),
      answer: { label: s, v: shapePicture(s) },
      wrong: othersThan(SHAPES, s).map((x) => ({ label: x, v: shapePicture(x) })),
      hint: [G.shapeHint[s]],
    })
  return choice({ prompt: G.whatShape, visual: shapePicture(s), answer: G.shapes[s], wrong: othersThan(SHAPES, s).map((x) => G.shapes[x]), hint: [G.shapeHint[s]] })
}

function countShapes(c: Ctx, max: number): Problem {
  const G = c.t.geo
  const target = pick(SHAPES)
  const k = rand(1, Math.min(5, max))
  const total = rand(k + 2, max + 2)
  const kinds: Shape[] = shuffle([...Array<Shape>(k).fill(target), ...Array.from({ length: total - k }, () => pick(othersThan(SHAPES, target)))])
  const cols = 5
  const cells = shuffle(Array.from({ length: 15 }, (_, i) => i)).slice(0, total)
  const items: GeoItem[] = kinds.map((s, i) => shapeItem(s, 30 + (cells[i] % cols) * 56, 30 + Math.floor(cells[i] / cols) * 54, 36, pick(PAINTS)))
  return numeric({ prompt: G.countShapes(G.shapesGen[target]), visual: geo(290, 170, items), answer: k, likely: [k + 1, k - 1, total], min: 1, fmt: c.n, hint: [G.shapeHint[target], c.t.h.counted(String(k))] })
}

const LINES: LineKind[] = ['point', 'line', 'ray', 'segment']

function pickLine(c: Ctx): Problem {
  const G = c.t.geo
  const k = pick(LINES)
  if (chance(0.6))
    return pictureChoice({
      prompt: G.whichLine(G.lines[k]),
      answer: { label: k, v: linePicture(k) },
      wrong: LINES.filter((x) => x !== k).map((x) => ({ label: x, v: linePicture(x) })),
      hint: [G.lineHint[k]],
    })
  return choice({ prompt: G.whatLine, visual: linePicture(k), answer: G.lines[k], wrong: LINES.filter((x) => x !== k).map((x) => G.lines[x]), hint: [G.lineHint[k]] })
}

const ANIMALS = ['🐱', '🐶', '🐰', '🦊', '🐻', '🐸', '🐷', '🐵']

function position(c: Ctx): Problem {
  const G = c.t.geo
  const row = shuffle(ANIMALS).slice(0, 5)
  const visual: Visual = { kind: 'objects', emoji: '', count: 5, items: row }
  const f = rand(0, 2)
  const wrongFrom = (ans: string) => shuffle(row.filter((x) => x !== ans))
  if (f === 0) {
    const i = rand(1, 3)
    return choice({ prompt: G.between(row[i - 1], row[i + 1]), visual, answer: row[i], wrong: wrongFrom(row[i]), hint: [G.hBetween(row[i - 1], row[i], row[i + 1])] })
  }
  if (f === 1) {
    const k = rand(0, 4)
    const fromLeft = chance()
    const ans = fromLeft ? row[k] : row[4 - k]
    return choice({ prompt: G.nth(k, fromLeft), visual, answer: ans, wrong: wrongFrom(ans), hint: [G.hNth(k, fromLeft, ans)] })
  }
  const i = rand(1, 3)
  const left = chance()
  const ans = left ? row[i - 1] : row[i + 1]
  return choice({ prompt: G.nextTo(row[i], left), visual, answer: ans, wrong: wrongFrom(ans), hint: [G.hSide, G.hNextTo(row[i], left, ans)] })
}

/** points on or off a line / segment */
function pointsOn(c: Ctx): Problem {
  const G = c.t.geo
  const kind = pick(['line', 'segment', 'ray'] as const)
  const a: Pt = [70, 80]
  const b: Pt = [250, 50]
  const at = (u: number): Pt => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]
  const items: GeoItem[] = lineItems(kind, kind === 'line' ? at(-0.35) : a, kind === 'segment' ? b : at(1.3))
  // fixed slots keep points away from the end points; "on" ones lie on the figure, others beside it
  const slots = shuffle([-0.22, 0.12, 0.3, 0.5, 0.7, 0.88, 1.2]).slice(0, rand(4, 6))
  let on = 0
  for (const u of slots) {
    const inside = kind === 'line' || (u >= 0 && (kind === 'ray' || u <= 1))
    const onLine = chance(0.55)
    const p = at(u)
    if (onLine && inside) on++
    items.push({ t: 'dot', x: p[0], y: p[1] + (onLine ? 0 : pick([-22, 22])) })
  }
  const n = slots.length
  return numeric({ prompt: G.pointsOn(G.linesLoc[kind]), visual: geo(320, 130, items), answer: on, likely: [on + 1, on - 1, n], fmt: c.n, hint: [G.lineHint[kind], G.hPointsOn] })
}

export const shapes1: Gen = (level, c) => {
  if (level === 1) return pickShape(c)
  if (level === 2) return countShapes(c, 6)
  if (level === 3) return pickLine(c)
  if (level === 4) return position(c)
  return pick([pointsOn, pointsOn, position, (cc: Ctx) => countShapes(cc, 8)])(c)
}

// ---------- grade 2 ----------

const SOLIDS2: Solid[] = ['cube', 'cuboid', 'cone', 'cylinder', 'sphere']

function pickSolid(c: Ctx, set: Solid[]): Problem {
  const G = c.t.geo
  const s = pick(set)
  const others = shuffle(othersThan(set, s)).slice(0, 3)
  if (chance(0.6))
    return pictureChoice({ prompt: G.whichSolid(G.solids[s]), answer: { label: s, v: solidPicture(s) }, wrong: others.map((x) => ({ label: x, v: solidPicture(x) })), hint: [G.solidHint[s]] })
  return choice({ prompt: G.whatSolid, visual: solidPicture(s), answer: G.solids[s], wrong: others.map((x) => G.solids[x]), hint: [G.solidHint[s]] })
}

function polygonCount(c: Ctx): Problem {
  const G = c.t.geo
  const n = rand(3, 8)
  const pts = irregular(n, 100, 75, 62)
  const what = rand(0, 2)
  return numeric({ prompt: G.howMany[what], visual: geo(200, 150, [poly(pts, pick(PAINTS))]), answer: n, likely: [n + 1, n - 1, n + 2], min: 3, fmt: c.n, hint: [G.hPolyRule(String(n))] })
}

function polygonName(c: Ctx): Problem {
  const G = c.t.geo
  if (chance(0.35)) {
    // regular vs irregular with the same number of sides
    const n = rand(3, 6)
    const fill = pick(PAINTS)
    const reg = geo(120, 110, [poly(regular(n, 60, 57, 44), fill)])
    return pictureChoice({
      prompt: G.whichRegular,
      answer: { label: 'reg', v: reg },
      wrong: [0, 1, 2].map((i) => ({ label: `irr${i}`, v: geo(120, 110, [poly(clearlyIrregular(n, 60, 57, 44), fill)]) })),
      hint: [G.hRegular],
    })
  }
  const n = rand(3, 8)
  const name = G.polygons[n - 3]
  if (chance())
    return pictureChoice({
      prompt: G.whichPolygon(name),
      answer: { label: String(n), v: geo(120, 110, [poly(irregular(n, 60, 55, 44), pick(PAINTS))]) },
      wrong: shuffle([3, 4, 5, 6, 7, 8].filter((x) => x !== n)).map((x) => ({ label: String(x), v: geo(120, 110, [poly(irregular(x, 60, 55, 44), pick(PAINTS))]) })),
      hint: [G.hPolyName(n, name)],
    })
  return choice({
    prompt: G.whatPolygon,
    visual: geo(200, 150, [poly(irregular(n, 100, 75, 62), pick(PAINTS))]),
    answer: name,
    wrong: [n - 1, n + 1, n + 2, n - 2].filter((x) => x >= 3 && x <= 8).map((x) => G.polygons[x - 3]),
    hint: [G.hPolyName(n, name)],
  })
}

function symmetryAxis(c: Ctx): Problem {
  const G = c.t.geo
  const good = symmetryPicture(true)
  const bad: { label: string; v: Visual }[] = []
  for (let i = 0; bad.length < 3 && i < 30; i++) {
    const b = symmetryPicture(false)
    if (!bad.some((x) => x.label === b.key)) bad.push({ label: b.key, v: b.v })
  }
  return pictureChoice({ prompt: G.whichAxis, answer: { label: good.key, v: good.v }, wrong: bad, hint: [G.hAxis, G.hAxisFold] })
}

function areaCells(c: Ctx): Problem {
  const G = c.t.geo
  if (chance(0.7)) {
    const cells = polyomino(rand(5, 14), 7, 5)
    return numeric({ prompt: G.cellsCount, visual: gridPicture(7, 5, cells), answer: cells.length, likely: [cells.length + 1, cells.length - 1, cells.length + 2], min: 1, fmt: c.n, hint: [c.t.measure.hCells(String(cells.length))] })
  }
  const sizes = shuffle([5, 6, 7, 8, 9, 10, 11]).slice(0, 4)
  const max = Math.max(...sizes)
  const pics = sizes.map((k) => ({ label: `s${k}`, v: gridPicture(5, 4, polyomino(k, 5, 4), 18) }))
  return pictureChoice({ prompt: G.largestArea, answer: pics[sizes.indexOf(max)], wrong: pics.filter((_, i) => sizes[i] !== max), hint: [G.hLargestArea, c.t.measure.hCells(String(max))] })
}

export const shapes2: Gen = (level, c) => {
  if (level === 1) return pickSolid(c, SOLIDS2)
  if (level === 2) return polygonCount(c)
  if (level === 3) return polygonName(c)
  if (level === 4) return symmetryAxis(c)
  return areaCells(c)
}

// ---------- grade 3 ----------

type AngleKind = 'acute' | 'right' | 'obtuse'
const randomAngle = (k: AngleKind) => (k === 'acute' ? rand(25, 70) : k === 'right' ? 90 : rand(110, 160))
const ANGLES: AngleKind[] = ['acute', 'right', 'obtuse']

function angleType(c: Ctx): Problem {
  const G = c.t.geo
  const k = pick(ANGLES)
  return options({ prompt: G.whatAngle, visual: anglePicture(randomAngle(k), rand(0, 11) * 30), options: ANGLES.map((x) => G.angles[x]), answer: ANGLES.indexOf(k), hint: [G.hAngles, G.angleHint[k]] })
}

function pickAngle(c: Ctx): Problem {
  const G = c.t.geo
  const k = pick(ANGLES)
  const others = ANGLES.filter((x) => x !== k)
  const kinds: AngleKind[] = [others[0], others[1], pick(others)]
  const pic = (kind: AngleKind, i: number) => {
    const a = randomAngle(kind)
    return { label: `${kind}${a}-${i}`, v: anglePicture(a, rand(0, 11) * 30, 130, 110) }
  }
  return pictureChoice({ prompt: G.whichAngle(G.angles[k]), answer: pic(k, 9), wrong: kinds.map(pic), hint: [G.hAngles, G.angleHint[k]] })
}

function linesRelation(c: Ctx): Problem {
  const G = c.t.geo
  const k = rand(0, 2) // parallel, perpendicular, intersecting
  const rot = rand(0, 11) * 15
  const o: Pt = [130, 75]
  const items: GeoItem[] = []
  const full = (p: Pt, a: number) => line(polar(p, 95, a), polar(p, 95, a + 180), { arrow: 'both' })
  if (k === 0) {
    const off = rand(22, 36)
    items.push(full(polar(o, off, rot + 90), rot), full(polar(o, -off, rot + 90), rot))
  } else {
    const between = k === 1 ? 90 : pick([40, 55, 125, 140])
    items.push(full(o, rot), full(o, rot + between))
  }
  return options({ prompt: G.whatLines, visual: geo(260, 150, items), options: G.lineRelations, answer: k, hint: [G.lineRelationHint[k]] })
}

function circleParts(c: Ctx): Problem {
  const G = c.t.geo
  const { mul, div } = c
  const cm = c.t.units.cm
  const o: Pt = [90, 80]
  const R = 60
  const a = rand(0, 11) * 30
  const circle: GeoItem = { t: 'path', d: ellipse(o[0], o[1], R, R), fill: 'soft' }
  const center: GeoItem = { t: 'dot', x: o[0], y: o[1] }
  if (chance(0.6)) {
    const r = rand(2, 9)
    const giveR = chance()
    const seg = giveR ? line(o, polar(o, R, a)) : line(polar(o, R, a), polar(o, R, a + 180))
    const lbl = polar(o, R / 2, a)
    const items = [circle, seg, center, { t: 'text' as const, x: lbl[0] + 4, y: lbl[1] - 8, s: `${giveR ? r : 2 * r} ${cm}` }]
    return giveR
      ? numeric({ prompt: G.diameterFromRadius(`${r} ${cm}`), visual: geo(180, 160, items), answer: 2 * r, likely: [r, r + 2, 4 * r], fmt: (x) => `${c.n(x)} ${cm}`, hint: [G.hDiameter, `d = 2 ${mul} ${r} = ${2 * r} ${cm}`] })
      : numeric({ prompt: G.radiusFromDiameter(`${2 * r} ${cm}`), visual: geo(180, 160, items), answer: r, likely: [4 * r, 2 * r + 2, r + 1], min: 1, fmt: (x) => `${c.n(x)} ${cm}`, hint: [G.hDiameter, `r = ${2 * r} ${div} 2 = ${r} ${cm}`] })
  }
  const k = rand(0, 1) // radius or diameter
  const seg = k === 0 ? line(o, polar(o, R, a)) : line(polar(o, R, a), polar(o, R, a + 180))
  return options({ prompt: G.whatSegment, visual: geo(180, 160, [circle, seg, center]), options: G.circleParts, answer: k, hint: [G.hCircleParts] })
}

/** pictures of a grid shape and its candidate reflection across a dashed vertical line */
function mirror(c: Ctx): Problem {
  const G = c.t.geo
  const cols = 8
  const rows = 5
  const axis = 4
  // shape lives in the left half
  const key = (xs: number[]) => [...xs].sort((a, b) => a - b).join(',')
  let cells: number[], right: number[], shifted: number[]
  // shapes that look the same mirrored (e.g. a 2x2 square) would make the mirror and a plain shift identical
  do {
    cells = polyomino(rand(4, 6), axis, rows).map((i) => Math.floor(i / axis) * cols + (i % axis))
    right = mirrorCells(cells, cols, axis)
    shifted = cells.map((i) => i + axis) // translated, not mirrored
  } while (key(shifted) === key(right))
  const flipped = right.map((i) => (rows - 1 - Math.floor(i / cols)) * cols + (i % cols)) // also upside down
  const pic = (other: number[]) => {
    const v = gridPicture(cols, rows, [...cells, ...other], 18)
    if (v.kind === 'geo') v.items.push(line([2 + axis * 18, 0], [2 + axis * 18, rows * 18 + 4], { dash: true }))
    return v
  }
  const colsOf = right.map((i) => i % cols)
  const rowsOf = right.map((i) => Math.floor(i / cols))
  const moved = [
    Math.max(...colsOf) < cols - 1 ? right.map((i) => i + 1) : right.map((i) => i - 1),
    Math.max(...rowsOf) < rows - 1 ? right.map((i) => i + cols) : right.map((i) => i - cols),
  ]
  // distinct pictures only (a flipped shape can equal a shifted one), all inside the right half
  const seen = new Set([key(right)])
  const wrong = [shifted, flipped, ...moved].filter((w) => w.every((i) => i % cols >= axis && i >= 0 && i < cols * rows) && !seen.has(key(w)) && !!seen.add(key(w)))
  if (wrong.length < 2) return mirror(c)
  return pictureChoice({ prompt: G.whichMirror, answer: { label: key(right), v: pic(right) }, wrong: wrong.map((w) => ({ label: key(w), v: pic(w) })), hint: [G.hMirror] })
}

const SOLIDS3: [Solid, number, number, number][] = [
  ['cube', 8, 12, 6],
  ['cuboid', 8, 12, 6],
  ['triPrism', 6, 9, 5],
  ['sqPyramid', 5, 8, 5],
  ['triPyramid', 4, 6, 4],
]

function solidParts(c: Ctx): Problem {
  const G = c.t.geo
  const [s, v, e, f] = pick(SOLIDS3)
  const what = rand(0, 2)
  const answer = [v, e, f][what]
  return numeric({ prompt: G.solidCount[what](G.solids[s]), visual: solidPicture(s, 160, 130), answer, likely: [v, e, f, answer + 1, answer - 1].filter((x) => x !== answer), min: 1, fmt: c.n, hint: [G.hSolidParts, G.solidFacts(G.solids[s], v, e, f)] })
}

export const angles3: Gen = (level, c) => {
  if (level === 1) return angleType(c)
  if (level === 2) return pickAngle(c)
  if (level === 3) return linesRelation(c)
  if (level === 4) return chance() ? circleParts(c) : mirror(c)
  return chance(0.75) ? solidParts(c) : pickSolid(c, ['cube', 'cuboid', 'triPrism', 'sqPyramid', 'triPyramid', 'cylinder', 'cone'])
}

// ---------- grade 4 ----------

function triangleBySides(c: Ctx): Problem {
  const G = c.t.geo
  const cm = c.t.units.cm
  const k = rand(0, 2) // scalene, isosceles, equilateral
  let a: number, b: number, s: number
  if (k === 2) a = b = s = rand(3, 9)
  else if (k === 1) {
    a = b = rand(4, 9)
    do s = rand(2, 2 * a - 1)
    while (s === a)
  } else {
    do [a, b, s] = [rand(3, 9), rand(3, 9), rand(3, 9)]
    while (a === b || b === s || a === s || a + b <= s || a + s <= b || b + s <= a)
  }
  const pts = triangleFromSides(a, b, s, 240, 170, 40)
  // sides of pts: AB = s, BC = a, CA = b
  return options({
    prompt: G.triangleBySides,
    visual: geo(240, 170, [poly(pts, 'soft'), ...sideLabels(pts, [s, a, b].map((x) => `${x} ${cm}`))]),
    options: G.bySides,
    answer: k,
    hint: [G.bySidesHint[k]],
  })
}

function triangleByAngles(c: Ctx): Problem {
  const G = c.t.geo
  const k = rand(0, 2) // acute, right, obtuse
  let A: number, B: number
  if (k === 1) [A, B] = shuffle([90, rand(30, 60)])
  else if (k === 2) [A, B] = shuffle([rand(105, 130), rand(20, 35)])
  else
    do [A, B] = [rand(50, 75), rand(50, 75)]
    while (180 - A - B >= 85 || 180 - A - B <= 40)
  const pts = triangleFromAngles(A, B, 220, 160)
  const items: GeoItem[] = [poly(pts, 'soft')]
  if (k === 1) {
    const i = A === 90 ? 0 : 1
    items.push(rightMark(pts[i], pts[(i + 1) % 3], pts[(i + 2) % 3]))
  }
  return options({ prompt: G.triangleByAngles, visual: geo(220, 160, items), options: G.byAngles, answer: k, hint: [G.byAnglesHint[k]] })
}

const LETTERS = 'ABCDEFGH'

function cellName(c: Ctx): Problem {
  const G = c.t.geo
  const cols = 6
  const rows = 5
  const x = rand(0, cols - 1)
  const y = rand(0, rows - 1) // from the bottom
  const cell = 24
  const e = pick(['⭐', '🍄', '🦊', '🍎', '🐞'])
  const name = (cx: number, cy: number) => `${LETTERS[cx]}${cy + 1}`
  const v = geo(cols * cell + 30, rows * cell + 30, [
    { t: 'grid', x: 24, y: 4, cols, rows, cell, axes: 'cells' },
    { t: 'text', x: 24 + x * cell + cell / 2, y: 4 + (rows - 1 - y) * cell + cell / 2 + 7, s: e, size: 18 },
  ])
  const wrong = [name(y < cols ? y : x, x < rows ? x : y), name(x, rows - 1 - y), name(Math.min(cols - 1, x + 1), y), name(x, Math.max(0, y - 1)), name(Math.max(0, x - 1), Math.min(rows - 1, y + 1))]
  return choice({ prompt: G.whichCell(e), visual: v, answer: name(x, y), wrong, hint: [G.hCell, G.hCellIs(LETTERS[x], String(y + 1))] })
}

function pointCoords(c: Ctx): Problem {
  const G = c.t.geo
  const size = 6
  const cell = 24
  let x: number, y: number
  do [x, y] = [rand(1, size), rand(1, size)]
  while (x === y)
  const P = pick(['A', 'B', 'C', 'K', 'M'])
  const px = 22 + x * cell
  const py = 6 + (size - y) * cell
  const v = geo(size * cell + 32, size * cell + 30, [{ t: 'grid', x: 22, y: 6, cols: size, rows: size, cell, axes: 'points' }, { t: 'dot', x: px, y: py }, { t: 'text', x: px + (x === size ? -11 : 10), y: py - 7, s: P, size: 15 }])
  const fmt = (a: number, b: number) => G.point(a, b)
  return choice({ prompt: G.coordsOf(P), visual: v, answer: fmt(x, y), wrong: [fmt(y, x), fmt(x + 1, y), fmt(x, y - 1), fmt(x - 1, y + 1)].filter((s) => !s.includes('-')), hint: [G.hCoords, G.hCoordsAre(P, x, y)] })
}

function compass(c: Ctx): Problem {
  const G = c.t.geo
  const x = rand(1, 4)
  const y = rand(1, 4)
  const dx = rand(-x, 6 - x) || 1
  const dy = rand(-y, 6 - y) || 2
  const tx = x + dx
  const ty = y + dy
  const fmt = (a: number, b: number) => G.point(a, b)
  return choice({
    prompt: G.walk(fmt(x, y), Math.abs(dx), dx > 0 ? 0 : 1, Math.abs(dy), dy > 0 ? 2 : 3),
    answer: fmt(tx, ty),
    wrong: [fmt(x - dx, y + dy), fmt(x + dy, y + dx), fmt(x + dx, y - dy), fmt(tx + 1, ty), fmt(tx, ty + 1), fmt(tx - 1, ty), fmt(tx, ty - 1)].filter((s) => !s.includes('-')),
    hint: [G.hCompass, `${x} ${dx > 0 ? '+' : '−'} ${Math.abs(dx)} = ${tx}`, `${y} ${dy > 0 ? '+' : '−'} ${Math.abs(dy)} = ${ty}`],
  })
}

export const triangles4: Gen = (level, c) => {
  if (level === 1) return triangleBySides(c)
  if (level === 2) return triangleByAngles(c)
  if (level === 3) return cellName(c)
  if (level === 4) return pointCoords(c)
  return pick([compass, compass, triangleBySides, triangleByAngles])(c)
}

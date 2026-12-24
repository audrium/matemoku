/** Pure helpers that build `geo` visuals (shapes, angles, solids, grids). Coordinates: y grows downwards. */
import type { GeoItem, Paint, Visual } from '../types'
import { pick, rand } from '../util'

export type Pt = [number, number]

const r1 = (x: number) => Math.round(x * 10) / 10
export const path = (pts: Pt[], closed = true) => pts.map(([x, y], i) => `${i ? 'L' : 'M'} ${r1(x)} ${r1(y)}`).join(' ') + (closed ? ' Z' : '')
export const poly = (pts: Pt[], fill?: Paint, extra: Partial<Extract<GeoItem, { t: 'path' }>> = {}): GeoItem => ({ t: 'path', d: path(pts), fill, ...extra })
export const line = (a: Pt, b: Pt, extra: Partial<Extract<GeoItem, { t: 'path' }>> = {}): GeoItem => ({ t: 'path', d: path([a, b], false), ...extra })
export const geo = (w: number, h: number, items: GeoItem[]): Visual => ({ kind: 'geo', w, h, items })

export const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M ${r1(cx - rx)} ${r1(cy)} A ${rx} ${ry} 0 1 0 ${r1(cx + rx)} ${r1(cy)} A ${rx} ${ry} 0 1 0 ${r1(cx - rx)} ${r1(cy)} Z`
/** lower (front) or upper (back) half of an ellipse */
const halfEllipse = (cx: number, cy: number, rx: number, ry: number, front: boolean) =>
  `M ${r1(cx - rx)} ${r1(cy)} A ${rx} ${ry} 0 0 ${front ? 0 : 1} ${r1(cx + rx)} ${r1(cy)}`

export const deg = (d: number) => (d * Math.PI) / 180
/** point at angle `a` degrees (counter-clockwise on screen, 0 = right) */
export const polar = ([x, y]: Pt, len: number, a: number): Pt => [x + len * Math.cos(deg(a)), y - len * Math.sin(deg(a))]

export function regular(n: number, cx: number, cy: number, r: number, rot = -90): Pt[] {
  return Array.from({ length: n }, (_, i) => [cx + r * Math.cos(deg(rot + (360 * i) / n)), cy + r * Math.sin(deg(rot + (360 * i) / n))] as Pt)
}

/** irregular convex polygon: random angles around a circle */
export function irregular(n: number, cx: number, cy: number, r: number): Pt[] {
  for (;;) {
    const gaps = Array.from({ length: n }, () => 0.6 + Math.random())
    const sum = gaps.reduce((a, b) => a + b, 0)
    let a = Math.random() * 360
    const pts = gaps.map((g) => {
      a += (g / sum) * 360
      return [cx + r * Math.cos(deg(a)), cy + r * Math.sin(deg(a))] as Pt
    })
    // reject shapes that look like they have fewer corners (almost straight angles)
    const ok = pts.every((p, i) => {
      const prev = pts[(i + n - 1) % n]
      const next = pts[(i + 1) % n]
      const v1 = [prev[0] - p[0], prev[1] - p[1]]
      const v2 = [next[0] - p[0], next[1] - p[1]]
      const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / Math.hypot(v1[0], v1[1]) / Math.hypot(v2[0], v2[1])
      return cos > -0.94
    })
    if (ok) return pts
  }
}

/** irregular polygon whose sides clearly differ (longest at least 1.4x the shortest) */
export function clearlyIrregular(n: number, cx: number, cy: number, r: number): Pt[] {
  for (;;) {
    const pts = irregular(n, cx, cy, r)
    const lens = pts.map((p, i) => Math.hypot(pts[(i + 1) % n][0] - p[0], pts[(i + 1) % n][1] - p[1]))
    if (Math.max(...lens) > 1.4 * Math.min(...lens)) return pts
  }
}

// ---------- flat shapes ----------

export type Shape = 'circle' | 'triangle' | 'square' | 'rectangle'
export const SHAPES: Shape[] = ['circle', 'triangle', 'square', 'rectangle']

export function shapeItem(s: Shape, cx: number, cy: number, size: number, fill: Paint): GeoItem {
  const h = size / 2
  if (s === 'circle') return { t: 'path', d: ellipse(cx, cy, h, h), fill }
  if (s === 'triangle') return poly(regular(3, cx, cy + h * 0.15, h * 1.1), fill)
  if (s === 'square') return poly([[cx - h * 0.85, cy - h * 0.85], [cx + h * 0.85, cy - h * 0.85], [cx + h * 0.85, cy + h * 0.85], [cx - h * 0.85, cy + h * 0.85]], fill)
  return poly([[cx - h * 1.25, cy - h * 0.6], [cx + h * 1.25, cy - h * 0.6], [cx + h * 1.25, cy + h * 0.6], [cx - h * 1.25, cy + h * 0.6]], fill)
}

export const PAINTS: Paint[] = ['a', 'b', 'c', 'd']

/** single shape centred in a small box (choice pictures) */
export const shapePicture = (s: Shape, fill: Paint = pick(PAINTS)) => geo(120, 100, [shapeItem(s, 60, 50, 64, fill)])

// ---------- point, line, ray, segment ----------

export type LineKind = 'point' | 'line' | 'ray' | 'segment'

export function lineItems(k: LineKind, a: Pt, b: Pt): GeoItem[] {
  if (k === 'point') return [{ t: 'dot', x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }]
  if (k === 'line') return [line(a, b, { arrow: 'both' })]
  if (k === 'ray') return [line(a, b, { arrow: 'end' }), { t: 'dot', x: a[0], y: a[1] }]
  return [line(a, b), { t: 'dot', x: a[0], y: a[1] }, { t: 'dot', x: b[0], y: b[1] }]
}

export const linePicture = (k: LineKind) => {
  const tilt = rand(-20, 20)
  const a = polar([80, 50], 62, 180 + tilt)
  const b = polar([80, 50], 62, tilt)
  return geo(160, 100, lineItems(k, a, b))
}

// ---------- angles ----------

/** angle of `a` degrees, first ray rotated by `rot`, scaled to fit the box */
export function anglePicture(a: number, rot: number, w = 160, h = 130): Visual {
  const [v, p1, p2] = fit([[0, 0], polar([0, 0], 1, rot), polar([0, 0], 1, rot + a)], w, h, 12)
  const r = 18
  const a0 = polar(v, r, rot)
  const a1 = polar(v, r, rot + a)
  const arc = `M ${r1(a0[0])} ${r1(a0[1])} A ${r} ${r} 0 ${a > 180 ? 1 : 0} 0 ${r1(a1[0])} ${r1(a1[1])}`
  return geo(w, h, [{ t: 'path', d: arc, thin: true }, line(v, p1), line(v, p2), { t: 'dot', x: v[0], y: v[1] }])
}

// ---------- solids ----------

export type Solid = 'cube' | 'cuboid' | 'cone' | 'cylinder' | 'sphere' | 'triPrism' | 'sqPyramid' | 'triPyramid'

/** oblique projection: depth goes up-right */
export function solidPicture(s: Solid, w = 140, h = 120): Visual {
  const cx = w / 2
  const cy = h / 2
  const items: GeoItem[] = []
  const dash = (a: Pt, b: Pt) => items.push(line(a, b, { dash: true, thin: true }))
  const box = (bw: number, bh: number, d: number) => {
    const dx = d * 0.7
    const dy = -d * 0.55
    const x0 = cx - (bw + dx) / 2
    const y0 = cy + (bh - dy) / 2 // front bottom-left
    const A: Pt = [x0, y0]
    const B: Pt = [x0 + bw, y0]
    const C: Pt = [x0 + bw, y0 - bh]
    const D: Pt = [x0, y0 - bh]
    const sh = (p: Pt): Pt => [p[0] + dx, p[1] + dy]
    items.push(poly([D, C, sh(C), sh(D)], 'soft'), poly([B, sh(B), sh(C), C], 'b'), poly([A, B, C, D], 'a'))
    dash(A, sh(A))
    dash(sh(A), sh(B))
    dash(sh(A), sh(D))
  }
  if (s === 'cube') box(60, 60, 44)
  else if (s === 'cuboid') box(86, 48, 40)
  else if (s === 'sphere') {
    items.push({ t: 'path', d: ellipse(cx, cy, 46, 46), fill: 'a' }, { t: 'path', d: halfEllipse(cx, cy, 46, 13, true), thin: true }, { t: 'path', d: halfEllipse(cx, cy, 46, 13, false), thin: true, dash: true })
  } else if (s === 'cylinder') {
    const rx = 34
    const ry = 11
    const top = cy - 34
    const bot = cy + 34
    items.push(
      { t: 'path', d: `M ${cx - rx} ${top} L ${cx - rx} ${bot} A ${rx} ${ry} 0 0 0 ${cx + rx} ${bot} L ${cx + rx} ${top} Z`, fill: 'a' },
      { t: 'path', d: halfEllipse(cx, bot, rx, ry, false), dash: true, thin: true },
      { t: 'path', d: ellipse(cx, top, rx, ry), fill: 'soft' },
    )
  } else if (s === 'cone') {
    const rx = 38
    const ry = 12
    const bot = cy + 36
    const apex: Pt = [cx, cy - 44]
    items.push(
      { t: 'path', d: `M ${apex[0]} ${apex[1]} L ${cx - rx} ${bot} A ${rx} ${ry} 0 0 0 ${cx + rx} ${bot} Z`, fill: 'a' },
      { t: 'path', d: halfEllipse(cx, bot, rx, ry, false), dash: true, thin: true },
    )
  } else if (s === 'sqPyramid' || s === 'triPyramid') {
    const bot = cy + 34
    const apex: Pt = [cx + 6, cy - 46]
    if (s === 'sqPyramid') {
      const A: Pt = [cx - 46, bot]
      const B: Pt = [cx + 26, bot]
      const C: Pt = [cx + 50, bot - 22]
      const D: Pt = [cx - 22, bot - 22]
      items.push(poly([A, B, apex], 'a'), poly([B, C, apex], 'b'))
      dash(A, D)
      dash(D, C)
      dash(D, apex)
    } else {
      const A: Pt = [cx - 44, bot]
      const B: Pt = [cx + 40, bot]
      const C: Pt = [cx + 8, bot - 26]
      items.push(poly([A, B, apex], 'a'), poly([B, C, apex], 'b'))
      dash(A, C)
    }
  } else {
    // triangular prism lying on a rectangle face
    const A: Pt = [cx - 50, cy + 30]
    const B: Pt = [cx + 6, cy + 30]
    const T: Pt = [cx - 22, cy - 18]
    const dx = 40
    const dy = -22
    const sh = (p: Pt): Pt => [p[0] + dx, p[1] + dy]
    items.push(poly([T, sh(T), sh(B), B], 'b'), poly([A, B, T], 'a'))
    dash(A, sh(A))
    dash(sh(A), sh(B))
    dash(sh(A), sh(T))
  }
  return geo(w, h, items)
}

// ---------- symmetry ----------

/** shape with a dashed line that is (or is not) a symmetry axis */
export function symmetryPicture(isAxis: boolean): { v: Visual; key: string } {
  const c: Pt = [60, 55]
  const fill = pick(PAINTS)
  const axisV = (len = 50): GeoItem => line([c[0], c[1] - len], [c[0], c[1] + len], { dash: true })
  const axisH = (len = 55): GeoItem => line([c[0] - len, c[1]], [c[0] + len, c[1]], { dash: true })
  const house: Pt[] = [[30, 90], [90, 90], [90, 50], [60, 22], [30, 50]]
  const arrow: Pt[] = [[14, 45], [64, 45], [64, 28], [104, 55], [64, 82], [64, 65], [14, 65]]
  const rect: Pt[] = [[18, 32], [102, 32], [102, 78], [18, 78]]
  const good: (() => [string, GeoItem[]])[] = [
    () => ['house-v', [poly(house, fill), axisV()]],
    () => ['iso-v', [poly([[25, 90], [95, 90], [60, 18]], fill), axisV()]],
    () => ['rect-v', [poly(rect, fill), axisV(36)]],
    () => ['rect-h', [poly(rect, fill), axisH()]],
    () => ['square-d', [poly([[28, 23], [92, 23], [92, 87], [28, 87]], fill), line([20, 15], [100, 95], { dash: true })]],
    () => ['arrow-h', [poly(arrow, fill), axisH()]],
    () => ['hex-v', [poly(regular(6, 60, 55, 38, 0), fill), axisV(48)]],
    () => ['circle', [{ t: 'path', d: ellipse(60, 55, 38, 38), fill }, line(polar(c, 48, 30), polar(c, 48, 210), { dash: true })]],
  ]
  const bad: (() => [string, GeoItem[]])[] = [
    () => ['rect-d', [poly(rect, fill), line([10, 26], [110, 84], { dash: true })]],
    () => ['para-v', [poly([[16, 80], [80, 80], [104, 30], [40, 30]], fill), axisV()]],
    () => ['scalene-v', [poly([[20, 88], [100, 88], [38, 22]], fill), axisV()]],
    () => ['house-h', [poly(house, fill), line([18, 62], [102, 62], { dash: true })]],
    () => ['arrow-v', [poly(arrow, fill), line([64, 10], [64, 100], { dash: true })]],
    () => ['L', [poly([[30, 20], [52, 20], [52, 70], [96, 70], [96, 90], [30, 90]], fill), axisV()]],
  ]
  const [key, items] = pick(isAxis ? good : bad)()
  return { v: geo(120, 110, items), key }
}

// ---------- grids ----------

/** random connected set of `n` cells inside cols x rows */
export function polyomino(n: number, cols: number, rows: number): number[] {
  const start = Math.floor(rows / 2) * cols + Math.floor(cols / 2)
  const set = new Set([start])
  while (set.size < n) {
    const cell = pick([...set])
    const [x, y] = [cell % cols, Math.floor(cell / cols)]
    const [dx, dy] = pick([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
    const nx = x + dx
    const ny = y + dy
    if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) set.add(ny * cols + nx)
  }
  return [...set]
}

export const gridPicture = (cols: number, rows: number, fill: number[], cell = 22): Visual =>
  geo(cols * cell + 4, rows * cell + 4, [{ t: 'grid', x: 2, y: 2, cols, rows, cell, fill }])

/** mirror cells of a shape across the vertical line after column `axis` */
export const mirrorCells = (cells: number[], cols: number, axis: number) =>
  cells.map((i) => {
    const x = i % cols
    const y = Math.floor(i / cols)
    return y * cols + (2 * axis - 1 - x)
  })

// ---------- triangles and polygons with side labels ----------

/** labels placed outside the middle of every side */
export function sideLabels(pts: Pt[], labels: (string | undefined)[], off = 14): GeoItem[] {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length
  return pts.flatMap((p, i) => {
    const s = labels[i]
    if (!s) return []
    const q = pts[(i + 1) % pts.length]
    const mx = (p[0] + q[0]) / 2
    const my = (p[1] + q[1]) / 2
    // outward normal of the side
    let nx = q[1] - p[1]
    let ny = p[0] - q[0]
    const l = Math.hypot(nx, ny)
    nx /= l
    ny /= l
    if ((mx - cx) * nx + (my - cy) * ny < 0) {
      nx = -nx
      ny = -ny
    }
    // labels are wider than tall: push them further out from steep sides
    return [{ t: 'text' as const, x: r1(mx + nx * (off + 16 * Math.abs(nx))), y: r1(my + ny * off + 5), s }]
  })
}

/** triangle with sides a (BC), b (CA), c (AB), scaled into the box */
export function triangleFromSides(a: number, b: number, c: number, w: number, h: number, pad = 26): Pt[] {
  const x = (b * b + c * c - a * a) / (2 * c)
  const y = Math.sqrt(Math.max(0, b * b - x * x))
  const raw: Pt[] = [[0, 0], [c, 0], [x, -y]]
  return fit(raw, w, h, pad)
}

/** triangle with angles A and B at the base (degrees) */
export function triangleFromAngles(A: number, B: number, w: number, h: number, pad = 22): Pt[] {
  const C = 180 - A - B
  // law of sines with base c = 1
  const b = Math.sin(deg(B)) / Math.sin(deg(C))
  const raw: Pt[] = [[0, 0], [1, 0], [b * Math.cos(deg(A)), -b * Math.sin(deg(A))]]
  return fit(raw, w, h, pad)
}

export function fit(raw: Pt[], w: number, h: number, pad: number): Pt[] {
  const xs = raw.map((p) => p[0])
  const ys = raw.map((p) => p[1])
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const k = Math.min((w - 2 * pad) / (maxX - minX || 1), (h - 2 * pad) / (maxY - minY || 1))
  const ox = (w - (maxX - minX) * k) / 2
  const oy = (h - (maxY - minY) * k) / 2
  return raw.map(([x, y]) => [ox + (x - minX) * k, oy + (y - minY) * k])
}

/** small square marking a right angle at vertex v between directions to p and q */
export function rightMark(v: Pt, p: Pt, q: Pt, s = 10): GeoItem {
  const u = (t: Pt): Pt => {
    const l = Math.hypot(t[0] - v[0], t[1] - v[1])
    return [((t[0] - v[0]) / l) * s, ((t[1] - v[1]) / l) * s]
  }
  const a = u(p)
  const b = u(q)
  return { t: 'path', d: path([[v[0] + a[0], v[1] + a[1]], [v[0] + a[0] + b[0], v[1] + a[1] + b[1]], [v[0] + b[0], v[1] + b[1]]], false), thin: true }
}

// ---------- unit cubes (volume) ----------

/** a x b x c stack of unit cubes in oblique projection; returns the drawing */
export function cubesPicture(a: number, b: number, c: number): Visual {
  const s = Math.min(34, 170 / (a + b * 0.6 + 1), 140 / (c + b * 0.5 + 1))
  const dx = s * 0.55
  const dy = -s * 0.45
  const w = a * s + b * dx + 8
  const h = c * s - b * dy + 8
  const items: GeoItem[] = []
  const ox = 4
  const oy = h - 4
  // draw back to front, bottom to top so nearer cubes cover farther ones
  for (let z = b - 1; z >= 0; z--)
    for (let y = 0; y < c; y++)
      for (let x = 0; x < a; x++) {
        const bx = ox + x * s + z * dx
        const by = oy - y * s + z * dy
        const F: Pt[] = [[bx, by], [bx + s, by], [bx + s, by - s], [bx, by - s]]
        const sh = (p: Pt): Pt => [p[0] + dx, p[1] + dy]
        items.push(poly([F[3], F[2], sh(F[2]), sh(F[3])], 'soft', { thin: true }), poly([F[1], sh(F[1]), sh(F[2]), F[2]], 'b', { thin: true }), poly(F, 'a', { thin: true }))
      }
  return geo(r1(w), r1(h), items)
}


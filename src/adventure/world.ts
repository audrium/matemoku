/**
 * The valley: a winding trail, terrain height, a river and where obstacles/collectibles sit.
 * Pure math (no rendering) so it can be tested and shared by all scene parts.
 * Coordinates: y up, the trail runs roughly along +z.
 */
import { CatmullRomCurve3, Vector3 } from 'three'
import { AREAS, modeOf, type Area, type ObstacleKind, type ObstacleMode } from './areas'

export type { ObstacleKind, ObstacleMode }

export interface Obstacle {
  index: number
  kind: ObstacleKind
  mode: ObstacleMode
  /** distance along the trail */
  s: number
  pos: Vector3
  /** unit direction of the trail at the obstacle (xz) */
  dir: Vector3
}

export const CORRIDOR = 8 // half-width the fox may stray from the trail
export const RIVER_HALF = 4.5 // river half-width
export const WATER_Y = -1.0
export const DECK_Y = 0.35
const BRIDGE_HALF = 1.6

// ---------- deterministic randomness + noise ----------

export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const hash = (x: number, y: number) => {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return h - Math.floor(h)
}

/** smooth value noise in [0, 1] */
export function noise(x: number, y: number) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const a = hash(xi, yi)
  const b = hash(xi + 1, yi)
  const c = hash(xi, yi + 1)
  const d = hash(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// ---------- polyline helper ----------

interface Polyline {
  pts: Vector3[]
  cum: number[]
  length: number
}

function polyline(pts: Vector3[]): Polyline {
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]))
  return { pts, cum, length: cum[cum.length - 1] }
}

/** nearest point on a polyline (xz plane): distance along it, signed lateral distance */
function project(pl: Polyline, x: number, z: number) {
  let best = Infinity
  let bestS = 0
  let bestSide = 0
  const { pts, cum } = pl
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i].x
    const az = pts[i].z
    const dx = pts[i + 1].x - ax
    const dz = pts[i + 1].z - az
    const len2 = dx * dx + dz * dz
    let t = ((x - ax) * dx + (z - az) * dz) / len2
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const px = ax + dx * t - x
    const pz = az + dz * t - z
    const d2 = px * px + pz * pz
    if (d2 < best) {
      best = d2
      bestS = cum[i] + Math.sqrt(len2) * t
      bestSide = dx * (z - az) - dz * (x - ax) > 0 ? 1 : -1
    }
  }
  return { s: bestS, d: Math.sqrt(best), side: bestSide }
}

function pointAt(pl: Polyline, s: number) {
  const { pts, cum } = pl
  s = Math.min(Math.max(s, 0), pl.length)
  let i = 1
  while (i < cum.length - 1 && cum[i] < s) i++
  const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)
  const p = pts[i - 1].clone().lerp(pts[i], t)
  const dir = pts[i].clone().sub(pts[i - 1]).setY(0).normalize()
  return { p, dir }
}

// ---------- the world ----------

/** how close the fox may come to an obstacle before it blocks (fork arches stand 4 m before it) */
export const stopDistance = (o: Pick<Obstacle, 'kind' | 'mode'>) =>
  o.kind === 'bridge' ? 8.5 : o.mode === 'boss' ? 7 : o.mode === 'fork' ? 4.6 : o.mode === 'pads' ? 2 : 3

/** fork archways: distance of the arch line before the obstacle, and the gap between arch centres */
export const ARCH_BACK = 4
export const ARCH_GAP = 3.6
/** sideways offset of arch i of n along `side` = (-dir.z, 0, dir.x).
 *  Careful: in the obstacle's own rotated frame (rotation.y = yaw(dir)) that side is local -x. */
export const archSlot = (i: number, n: number) => (i - (n - 1) / 2) * ARCH_GAP

/** rotation.y that turns a model's +Z towards `dir` */
export const yaw = (dir: Vector3) => Math.atan2(dir.x, dir.z)

/** sea level shore line for areas with an open sea: land on +x, sea beyond x < SHORE_X */
const SHORE_X = -70

export function createWorld(area: Area = AREAS[0]) {
  const curve = new CatmullRomCurve3(area.trail.map(([x, z]) => new Vector3(x, 0, z)), false, 'centripetal')
  const trail = polyline(curve.getSpacedPoints(500))
  const L = trail.length
  const kinds = area.kinds

  // obstacles spaced evenly; the bridge sits where the river crosses
  const obstacles: Obstacle[] = kinds.map((kind, i) => {
    const s = 24 + i * ((L - 70) / (kinds.length - 1))
    const { p, dir } = pointAt(trail, s)
    return { index: i, kind, mode: modeOf(kind), s, pos: p, dir }
  })

  // river: a wavy line crossing the trail at the bridge, perpendicular to the trail
  const bridge = obstacles.find((o) => o.kind === 'bridge')!
  const across = new Vector3(-bridge.dir.z, 0, bridge.dir.x)
  const riverPts: Vector3[] = []
  for (let u = -260; u <= 260; u += 8) {
    const wiggle = Math.sin(u * 0.03) * 10 * smoothstep(20, 80, Math.abs(u))
    riverPts.push(bridge.pos.clone().addScaledVector(across, u).addScaledVector(bridge.dir, wiggle))
  }
  const river = polyline(riverPts)

  const trailAt = (x: number, z: number) => project(trail, x, z)
  const riverDist = (x: number, z: number) => project(river, x, z).d

  /** terrain height; `dTrail`/`dRiver` can be passed when already known */
  function heightAt(x: number, z: number, dTrail = trailAt(x, z).d, dRiver = riverDist(x, z)) {
    const gentle = 1.6 * Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.035) + 1.2 * (noise(x * 0.04, z * 0.04) - 0.5) * 2
    const hills = (noise(x * 0.012 + 7, z * 0.012) * 26 + noise(x * 0.05, z * 0.05) * 4) * smoothstep(10, 70, dTrail)
    const land = gentle * (0.35 + 0.65 * smoothstep(3, 20, dTrail)) + hills
    const banks = smoothstep(RIVER_HALF, RIVER_HALF + 16, dRiver)
    const channel = 1 - smoothstep(RIVER_HALF * 0.5, RIVER_HALF + 1.5, dRiver)
    // the trail runs on a low embankment so it stays well above any water
    const h = (land + 0.7 * (1 - smoothstep(5, 14, dTrail))) * banks - 2.4 * channel
    if (!area.theme.sea) return h
    // beach sloping into the sea
    const shore = smoothstep(SHORE_X - 35, SHORE_X + 10, x + Math.sin(z * 0.02) * 12)
    return h * shore - 5 * (1 - shore)
  }

  /** 1 on the beach next to the sea, 0 inland (always 0 without a sea) */
  const beachAt = (x: number, z: number) => (area.theme.sea ? 1 - smoothstep(SHORE_X + 5, SHORE_X + 45, x + Math.sin(z * 0.02) * 12) : 0)

  /** height the fox stands on (bridge deck over the river once it is built) */
  function groundAt(x: number, z: number, bridgeBuilt: boolean) {
    const t = trailAt(x, z)
    const dr = riverDist(x, z)
    const h = heightAt(x, z, t.d, dr)
    if (bridgeBuilt && dr < RIVER_HALF + 3 && t.d < BRIDGE_HALF + 0.5) return Math.max(h, DECK_Y)
    return h
  }

  /** how far from the trail the fox may go at this spot (narrow on the bridge) */
  const corridorAt = (x: number, z: number) => (riverDist(x, z) < RIVER_HALF + 3 ? BRIDGE_HALF : CORRIDOR)

  const at = (s: number) => pointAt(trail, s)

  /** `count` points spread across the trail, `back` metres before the obstacle, `gap` apart */
  function spread(o: Obstacle, count: number, back: number, gap: number) {
    const side = new Vector3(-o.dir.z, 0, o.dir.x)
    const base = at(o.s - back).p
    return Array.from({ length: count }, (_, i) => base.clone().addScaledVector(side, (i - (count - 1) / 2) * gap))
  }
  /** answer stones in front of a pads/order obstacle */
  const padPositions = (o: Obstacle, count: number) => spread(o, count, 7, 2.8)
  /** centre of the arch line: straight back from the obstacle, exactly where the wall model stands */
  const archBase = (o: Obstacle) => o.pos.clone().addScaledVector(o.dir, -ARCH_BACK)
  /** archway centres of a fork obstacle */
  const archPositions = (o: Obstacle, count: number) => {
    const side = new Vector3(-o.dir.z, 0, o.dir.x)
    return Array.from({ length: count }, (_, i) => archBase(o).addScaledVector(side, archSlot(i, count)))
  }
  /** position relative to the arch line centre: `off` sideways (positive = towards +side), `along` forwards.
   *  Straight-line coordinates, not trail distance: on a curve the outer arches sit at a different trail s. */
  function archOffset(o: Obstacle, x: number, z: number) {
    const base = archBase(o)
    return (x - base.x) * -o.dir.z + (z - base.z) * o.dir.x
  }
  function archAlong(o: Obstacle, x: number, z: number) {
    const base = archBase(o)
    return (x - base.x) * o.dir.x + (z - base.z) * o.dir.z
  }

  /** items to pick up before a collect obstacle (more than any answer needs): two lanes along the trail
   *  edges, so the middle stays a free runway to the basket and neighbours are ~4 m apart */
  const ITEMS = 12
  const itemPositions = (o: Obstacle) => {
    const r = rng(1000 + o.index)
    return Array.from({ length: ITEMS }, (_, i) => {
      const { p, dir } = at(o.s - 30 + (i / (ITEMS - 1)) * 24)
      return p.addScaledVector(new Vector3(-dir.z, 0, dir.x), (i % 2 ? 1 : -1) * 4.4 + (r() - 0.5) * 0.6)
    })
  }

  // collectible stars along the trail, kept away from obstacles (collect areas need more room)
  const stars: Vector3[] = []
  for (let s = 14; s < L - 20; s += 8) {
    if (obstacles.some((o) => s > o.s - (o.mode === 'collect' ? 34 : 18) && s < o.s + 4)) continue
    const { p, dir } = at(s)
    const side = new Vector3(-dir.z, 0, dir.x)
    stars.push(p.addScaledVector(side, Math.sin(s * 0.15) * 3.5))
  }

  return { area, beachAt, trail, river, length: L, obstacles, trailAt, riverDist, heightAt, groundAt, corridorAt, at, padPositions, archPositions, archOffset, archAlong, itemPositions, stars, bridge }
}

export type World = ReturnType<typeof createWorld>

/** terrain extent */
export const BOUNDS = { minX: -210, maxX: 210, minZ: -130, maxZ: 560 }

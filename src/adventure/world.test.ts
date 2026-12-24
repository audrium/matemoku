import { describe, expect, it } from 'vitest'
import { AREAS, levelFor, modeOf, targetOf } from './areas'
import { Vector3 } from 'three'
import { ARCH_BACK, CORRIDOR, RIVER_HALF, WATER_Y, archSlot, createWorld, yaw } from './world'

describe.each(AREAS)('$id layout', (area) => {
  const w = createWorld(area)

  it('has exactly one water crossing, the boss last and obstacles in order along the trail', () => {
    expect(area.kinds.filter((k) => k === 'bridge')).toHaveLength(1)
    expect(area.kinds.filter((k) => k === 'boss')).toHaveLength(1)
    expect(area.kinds.at(-1)).toBe('boss')
    expect(targetOf(area)).toBe(area.kinds.length - 1 + area.bossHits)
    w.obstacles.forEach((o, i) => i && expect(o.s).toBeGreaterThan(w.obstacles[i - 1].s + 25))
    expect(w.obstacles.at(-1)!.s).toBeLessThan(w.length - 10)
  })

  it('makes questions harder along the trail, up to level 5', () => {
    const levels = area.kinds.map((_, i) => levelFor(area, i))
    levels.forEach((l, i) => i && expect(l).toBeGreaterThanOrEqual(levels[i - 1]))
    expect(levels[0]).toBe(area.levelBase)
    expect(levels.at(-1)).toBe(5)
  })

  it('crosses the water exactly at the bridge and nowhere else', () => {
    expect(w.riverDist(w.bridge.pos.x, w.bridge.pos.z)).toBeLessThan(0.5)
    for (let s = 0; s < w.length; s += 2) {
      if (Math.abs(s - w.bridge.s) < 12) continue
      const { p } = w.at(s)
      expect(w.riverDist(p.x, p.z), `s=${s}`).toBeGreaterThan(RIVER_HALF + 2)
    }
  })

  it('keeps stones, arches, items and stars reachable inside the corridor', () => {
    const inside = (p: { x: number; z: number }) => expect(w.trailAt(p.x, p.z).d).toBeLessThan(CORRIDOR - 1)
    for (const o of w.obstacles) {
      const m = modeOf(o.kind)
      if (m === 'pads') w.padPositions(o, 4).forEach(inside)
      if (m === 'fork') w.archPositions(o, 4).forEach(inside)
      if (m === 'collect') w.itemPositions(o).forEach(inside)
    }
    for (const o of w.obstacles.filter((o) => o.mode === 'collect')) {
      // items far enough apart that the fox (pickup radius ~1.3 m) never grabs two at once
      const pts = w.itemPositions(o)
      pts.forEach((p, i) => pts.slice(i + 1).forEach((q) => expect(p.distanceTo(q)).toBeGreaterThan(2.8)))
      // and the middle of the trail stays free to run to the basket
      pts.forEach((p) => expect(w.trailAt(p.x, p.z).d).toBeGreaterThan(3.2))
    }
    w.stars.forEach(inside)
    expect(w.stars.length).toBeGreaterThan(15)
  })

  it('draws each fork answer at the arch the game logic uses for it (labels were mirrored once)', () => {
    for (const o of w.obstacles.filter((o) => o.mode === 'fork'))
      for (const n of [3, 4]) {
        const logic = w.archPositions(o, n)
        for (let i = 0; i < n; i++) {
          // the label is drawn at local (-archSlot, 0, -ARCH_BACK) inside a group at o.pos rotated by yaw(o.dir)
          const drawn = new Vector3(-archSlot(i, n), 0, -ARCH_BACK).applyAxisAngle(new Vector3(0, 1, 0), yaw(o.dir)).add(o.pos)
          expect(drawn.distanceTo(logic[i].clone().setY(o.pos.y))).toBeLessThan(0.01)
          // and running through that spot picks arch i
          expect(Math.round(w.archOffset(o, drawn.x, drawn.z) / 3.6 + (n - 1) / 2) + 0).toBe(i) // + 0 turns -0 into 0
        }
      }
  })

  it('has walkable terrain along the trail and a deck over the water once built', () => {
    for (let s = 0; s < w.length; s += 1) {
      const { p } = w.at(s)
      const h = w.groundAt(p.x, p.z, true)
      expect(Number.isFinite(h)).toBe(true)
      expect(h, `s=${s}`).toBeGreaterThan(WATER_Y + 0.25)
    }
  })
})

import { describe, expect, it } from 'vitest'
import { TARGET } from '../game/session'
import { CORRIDOR, KINDS, RIVER_HALF, WATER_Y, createWorld } from './world'

describe('valley layout', () => {
  const w = createWorld()

  it('has one obstacle per session target, in order along the trail', () => {
    expect(KINDS.length).toBe(TARGET)
    w.obstacles.forEach((o, i) => i && expect(o.s).toBeGreaterThan(w.obstacles[i - 1].s + 25))
    expect(w.obstacles.at(-1)!.s).toBeLessThan(w.length - 10)
  })

  it('crosses the river exactly at the bridge and nowhere else', () => {
    expect(w.riverDist(w.bridge.pos.x, w.bridge.pos.z)).toBeLessThan(0.5)
    for (let s = 0; s < w.length; s += 2) {
      if (Math.abs(s - w.bridge.s) < 12) continue
      const { p } = w.at(s)
      expect(w.riverDist(p.x, p.z), `s=${s}`).toBeGreaterThan(RIVER_HALF + 2)
    }
  })

  it('keeps answer stones and stars reachable inside the corridor', () => {
    for (const o of w.obstacles.filter((o) => o.mode === 'pads'))
      for (const p of w.padPositions(o, 4)) expect(w.trailAt(p.x, p.z).d).toBeLessThan(CORRIDOR - 1)
    for (const p of w.stars) expect(w.trailAt(p.x, p.z).d).toBeLessThan(CORRIDOR - 1)
    expect(w.stars.length).toBeGreaterThan(20)
  })

  it('has walkable terrain along the trail and a deck over the river once built', () => {
    for (let s = 0; s < w.length; s += 1) {
      const { p } = w.at(s)
      const h = w.groundAt(p.x, p.z, true)
      expect(Number.isFinite(h)).toBe(true)
      expect(h, `s=${s}`).toBeGreaterThan(WATER_Y + 0.25)
    }
  })
})

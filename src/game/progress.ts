import { AREAS } from '../adventure/areas'
import { levelKey } from '../storage/store'
import { GRADES, LEVELS } from './curriculum'
import type { GradeNo } from './types'

export interface TopicProgress {
  /** stars per level, 0 = not done */
  stars: number[]
  done: number
  starSum: number
  /** first level not done yet, or LEVELS + 1 when complete */
  current: number
}

export function topicProgress(all: Record<string, number>, grade: GradeNo, topic: string): TopicProgress {
  const stars = Array.from({ length: LEVELS }, (_, i) => all[levelKey(grade, topic, i + 1)] ?? 0)
  const done = stars.filter((s) => s > 0).length
  const firstOpen = stars.findIndex((s) => s === 0)
  return { stars, done, starSum: stars.reduce((a, b) => a + b, 0), current: firstOpen === -1 ? LEVELS + 1 : firstOpen + 1 }
}

/** Levels unlock in order; level 1 is always open. */
export const isUnlocked = (p: TopicProgress, level: number) => level === 1 || p.stars[level - 2] > 0

export function gradeProgress(all: Record<string, number>, grade: GradeNo) {
  const topics = GRADES[grade].map((t) => topicProgress(all, grade, t.id))
  return { starSum: topics.reduce((a, p) => a + p.starSum, 0), maxStars: topics.length * LEVELS * 3 }
}

export const AREA_COUNT = AREAS.length

/** 3D adventure areas unlock in order like levels; stars are stored under `<grade>/adventure/<area>`. */
export const areaUnlocked = (all: Record<string, number>, grade: GradeNo, area: number) => area === 1 || (all[levelKey(grade, 'adventure', area - 1)] ?? 0) > 0

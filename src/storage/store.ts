/**
 * Player progress, persisted in localStorage.
 * shortcut: one progress per browser, no accounts; swap `load`/`persist` for an API when auth arrives.
 */
import { useSyncExternalStore } from 'react'
import type { GradeNo, Lang } from '../game/types'

export interface SaveData {
  v: 1
  xp: number
  /** consecutive days played; `last` is a local YYYY-MM-DD */
  streak: { days: number; last: string }
  /** best stars (1-3) per level key `grade/topic/level` */
  stars: Record<string, number>
  lang: Lang
  sound: boolean
}

const KEY = 'matemoku:v1'

const fresh = (): SaveData => ({
  v: 1,
  xp: 0,
  streak: { days: 0, last: '' },
  stars: {},
  lang: 'lt',
  sound: true,
})

function load(): SaveData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return fresh()
    const d = JSON.parse(raw) as Partial<SaveData>
    // validate shape: storage is user-editable
    const base = fresh()
    return {
      v: 1,
      xp: typeof d.xp === 'number' && d.xp >= 0 ? d.xp : 0,
      streak: d.streak && typeof d.streak.days === 'number' && typeof d.streak.last === 'string' ? d.streak : base.streak,
      stars: d.stars && typeof d.stars === 'object' ? d.stars : {},
      lang: d.lang === 'en' || d.lang === 'lt' ? d.lang : base.lang,
      sound: typeof d.sound === 'boolean' ? d.sound : true,
    }
  } catch {
    return fresh()
  }
}

let state = load()
const listeners = new Set<() => void>()

function set(next: SaveData) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // storage full or blocked (private mode): keep playing in memory
  }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useStore = () => useSyncExternalStore(subscribe, () => state)
export const getState = () => state

export const levelKey = (grade: GradeNo, topic: string, level: number) => `${grade}/${topic}/${level}`

const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const actions = {
  setLang: (lang: Lang) => set({ ...state, lang }),
  toggleSound: () => set({ ...state, sound: !state.sound }),
  addXp(amount: number, now = new Date()) {
    const today = day(now)
    const yesterday = day(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
    const { days, last } = state.streak
    const streak = last === today ? state.streak : { days: last === yesterday ? days + 1 : 1, last: today }
    set({ ...state, xp: state.xp + amount, streak })
  },
  saveStars(key: string, stars: number) {
    if ((state.stars[key] ?? 0) >= stars) return
    set({ ...state, stars: { ...state.stars, [key]: stars } })
  },
  reset: () => set({ ...fresh(), lang: state.lang, sound: state.sound }),
}

/** Streak shown to the user: 0 if the last play day is older than yesterday. */
export function liveStreak(s: SaveData, now = new Date()): number {
  const today = day(now)
  const yesterday = day(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
  return s.streak.last === today || s.streak.last === yesterday ? s.streak.days : 0
}

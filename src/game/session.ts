/** Pure game-session state machine: hearts, streak bonus, progress, stars. */
import type { Problem } from './types'

export const MAX_HEARTS = 5
export const HEART_STREAK = 3
export const TARGET = 10
export const XP_FIRST_TRY = 10
export const XP_AFTER_HINT = 5

export type Phase = 'ask' | 'correct' | 'wrong' | 'done' | 'failed'

export interface Session {
  problem: Problem
  /** correct answers needed to finish */
  target: number
  phase: Phase
  solved: number
  hearts: number
  /** first-try correct answers in a row, towards the next bonus heart */
  streak: number
  /** correct in a row, for display */
  combo: number
  mistakes: number
  xp: number
  /** wrong choices picked for the current problem */
  wrong: number[]
  /** what the last answer earned, for feedback */
  gainedXp: number
  gainedHeart: boolean
}

export const start = (problem: Problem, target = TARGET): Session => ({
  problem,
  target,
  phase: 'ask',
  solved: 0,
  hearts: MAX_HEARTS,
  streak: 0,
  combo: 0,
  mistakes: 0,
  xp: 0,
  wrong: [],
  gainedXp: 0,
  gainedHeart: false,
})

export function answer(s: Session, choice: number): Session {
  if (s.phase !== 'ask' && s.phase !== 'wrong') return s
  if (s.wrong.includes(choice)) return s
  if (choice !== s.problem.answer) {
    const hearts = s.hearts - 1
    return { ...s, hearts, mistakes: s.mistakes + 1, streak: 0, combo: 0, wrong: [...s.wrong, choice], gainedXp: 0, gainedHeart: false, phase: hearts <= 0 ? 'failed' : 'wrong' }
  }
  const firstTry = s.wrong.length === 0
  const gainedXp = firstTry ? XP_FIRST_TRY : XP_AFTER_HINT
  let streak = firstTry ? s.streak + 1 : 0
  let hearts = s.hearts
  let gainedHeart = false
  if (streak >= HEART_STREAK) {
    streak = 0
    if (hearts < MAX_HEARTS) {
      hearts++
      gainedHeart = true
    }
  }
  const solved = s.solved + 1
  return {
    ...s,
    solved,
    hearts,
    streak,
    combo: s.combo + 1,
    xp: s.xp + gainedXp,
    gainedXp,
    gainedHeart,
    phase: solved >= s.target ? 'done' : 'correct',
  }
}

export const next = (s: Session, problem: Problem): Session => ({ ...s, problem, phase: 'ask', wrong: [], gainedXp: 0, gainedHeart: false })

export const stars = (mistakes: number) => (mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1)

/** Bonus points for finishing a level. */
export const levelBonus = (starCount: number) => starCount * 10

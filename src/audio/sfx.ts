/** Tiny synthesized sound effects (Web Audio), no audio files needed. */
import { getState } from '../storage/store'

let ctx: AudioContext | undefined

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.18) {
  if (!ctx) ctx = new AudioContext()
  const t0 = ctx.currentTime + start
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g).connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.05)
}

const SOUNDS = {
  click: () => tone(660, 0, 0.06, 'triangle', 0.08),
  correct: () => {
    tone(784, 0, 0.12, 'triangle')
    tone(1175, 0.09, 0.22, 'triangle')
  },
  wrong: () => {
    tone(220, 0, 0.18, 'sawtooth', 0.07)
    tone(185, 0.12, 0.25, 'sawtooth', 0.07)
  },
  heart: () => [988, 1319, 1568].forEach((f, i) => tone(f, i * 0.07, 0.15, 'sine', 0.12)),
  chime: () => {
    tone(1568, 0, 0.12, 'sine', 0.08)
    tone(2093, 0.06, 0.2, 'sine', 0.07)
  },
  done: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.1, 0.3, 'triangle', 0.14)),
  failed: () => [392, 330, 262].forEach((f, i) => tone(f, i * 0.15, 0.3, 'triangle', 0.1)),
}

export function play(name: keyof typeof SOUNDS) {
  if (!getState().sound) return
  try {
    SOUNDS[name]()
  } catch {
    // audio not available - ignore
  }
}

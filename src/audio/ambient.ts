/**
 * Synthesized ambience for the 3D areas: wind, birds or gulls, a stream or waves and a gentle pentatonic tune.
 * shortcut: procedural audio only; swap in recorded CC0 tracks if richer music is wanted.
 */
export type AmbienceKind = 'valley' | 'winter' | 'seaside' | 'castle'

export function createAmbience(kind: AmbienceKind = 'valley') {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)

  const noiseBuffer = (() => {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = b.getChannelData(0)
    let last = 0
    for (let i = 0; i < d.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02 // brownish noise
      d[i] = last * 3.5
    }
    return b
  })()

  const loopNoise = (filter: BiquadFilterType, freq: number, gain: number) => {
    const src = ctx.createBufferSource()
    src.buffer = noiseBuffer
    src.loop = true
    const f = ctx.createBiquadFilter()
    f.type = filter
    f.frequency.value = freq
    const g = ctx.createGain()
    g.gain.value = gain
    src.connect(f).connect(g).connect(master)
    src.start()
    return g
  }

  const winter = kind === 'winter'
  const wind = loopNoise('lowpass', winter ? 700 : 500, winter ? 0.5 : 0.35)
  // a frozen river makes no sound
  const stream = loopNoise('bandpass', 1400, 0)
  if (kind === 'seaside') {
    // surf: low noise swelling slowly like waves on a beach
    const surf = loopNoise('lowpass', 380, 0.25)
    const swell = ctx.createOscillator()
    const depth = ctx.createGain()
    swell.frequency.value = 0.11
    depth.gain.value = 0.22
    swell.connect(depth).connect(surf.gain)
    swell.start()
  }

  // slow gusts
  const lfo = ctx.createOscillator()
  const lfoGain = ctx.createGain()
  lfo.frequency.value = 0.07
  lfoGain.gain.value = 0.18
  lfo.connect(lfoGain).connect(wind.gain)
  lfo.start()

  const music = ctx.createGain()
  music.gain.value = 0.1
  music.connect(master)

  function note(freq: number, at: number, dur: number, type: OscillatorType, gain: number, out: AudioNode) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.value = freq
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(gain, at + 0.04)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    o.connect(g).connect(out)
    o.start(at)
    o.stop(at + dur + 0.1)
  }

  /** a seagull: a falling, slightly rough cry */
  function gull() {
    const t = ctx.currentTime
    for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      const at = t + i * 0.28
      o.type = 'sawtooth'
      o.frequency.setValueAtTime(1500, at)
      o.frequency.exponentialRampToValueAtTime(800, at + 0.22)
      const f = ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = 1300
      g.gain.setValueAtTime(0.0001, at)
      g.gain.exponentialRampToValueAtTime(0.03, at + 0.03)
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25)
      o.connect(f).connect(g).connect(master)
      o.start(at)
      o.stop(at + 0.3)
    }
  }

  function chirp() {
    const t = ctx.currentTime
    const base = 2400 + Math.random() * 1600
    for (let i = 0; i < 2 + Math.floor(Math.random() * 4); i++) {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      const at = t + i * 0.12
      o.frequency.setValueAtTime(base, at)
      o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.4), at + 0.08)
      g.gain.setValueAtTime(0.0001, at)
      g.gain.exponentialRampToValueAtTime(0.05, at + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.1)
      o.connect(g).connect(master)
      o.start(at)
      o.stop(at + 0.15)
    }
  }

  // C major pentatonic, wandering melody over soft chords
  const scale = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3]
  const chords = [
    [130.8, 196, 261.6],
    [110, 164.8, 220],
    [87.3, 130.8, 174.6],
    [98, 146.8, 196],
  ]
  let step = 0
  let degree = 2
  let timers: number[] = []

  function tick() {
    const t = ctx.currentTime + 0.05
    if (step % 8 === 0) chords[(step / 8) % chords.length].forEach((f) => note(f, t, 3.8, 'sine', 0.22, music))
    if (Math.random() < 0.7) {
      degree = Math.min(scale.length - 1, Math.max(0, degree + Math.floor(Math.random() * 5) - 2))
      note(scale[degree], t, 0.9, 'triangle', 0.3, music)
    }
    step++
  }

  return {
    start() {
      ctx.resume()
      master.gain.setTargetAtTime(0.6, ctx.currentTime, 1)
      timers.push(window.setInterval(tick, 480))
      const call = kind === 'seaside' ? gull : kind === 'winter' ? null : chirp
      const birds = () => {
        call?.()
        timers.push(window.setTimeout(birds, (kind === 'seaside' ? 5000 : 2500) + Math.random() * 6000))
      }
      if (call) birds()
    },
    setEnabled(on: boolean) {
      master.gain.setTargetAtTime(on ? 0.6 : 0, ctx.currentTime, 0.3)
    },
    /** 0..1: how close the fox is to the river */
    setRiver(near: number) {
      stream.gain.setTargetAtTime(winter ? 0 : near * 0.5, ctx.currentTime, 0.4)
    },
    stop() {
      timers.forEach((id) => (clearInterval(id), clearTimeout(id)))
      timers = []
      ctx.close()
    },
  }
}

export type Ambience = ReturnType<typeof createAmbience>

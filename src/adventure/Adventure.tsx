import { Canvas } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { secondsSince, trackEvent } from '../analytics'
import { createAmbience, type Ambience } from '../audio/ambient'
import { play } from '../audio/sfx'
import { Fox, type Mood as FoxMood } from '../components/Fox'
import { MathText } from '../components/MathText'
import { VisualView } from '../components/VisualView'
import { generate } from '../game/curriculum'
import { MAX_HEARTS, answer, levelBonus, next, start, stars as starsFor, type Session } from '../game/session'
import type { GradeNo, Lang, Problem } from '../game/types'
import { pick } from '../game/util'
import { useT } from '../i18n'
import { navigate, paths } from '../router'
import { actions, levelKey, useStore } from '../storage/store'
import { Player, Sun, newGame, type GameEvents } from './Player'
import { Landmarks, Obstacles, Stars } from './Props'
import { Flowers, Grass, Rocks, Sky, Terrain, Trees, Water } from './Scenery'
import { KINDS, PAD_KINDS, createWorld, smoothstep } from './world'
import './adventure.css'

type Phase = 'intro' | 'play' | 'popup' | 'failed' | 'done'

/** Problem for obstacle `i`: difficulty grows along the trail; answer stones need short answers. */
function problemFor(grade: GradeNo, i: number, lang: Lang): Problem {
  const level = Math.min(5, 1 + Math.floor(i / 2))
  const pads = PAD_KINDS.includes(KINDS[i])
  let p = generate(grade, 'mix', level, lang)
  for (let k = 0; pads && k < 40 && (p.visual || p.choices.some((c) => c.length > 9)); k++) p = generate(grade, 'mix', level, lang)
  return p
}

// Probe once and free the probe context: browsers keep only ~16 live WebGL contexts and drop the
// oldest (the game canvas) when more are created, which blanked the scene for a few seconds.
let webgl: boolean | undefined
const hasWebGL = () => {
  if (webgl === undefined) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2')
      webgl = !!gl
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    } catch {
      webgl = false
    }
  }
  return webgl
}

export default function Adventure({ grade }: { grade: GradeNo }) {
  const t = useT()
  const { lang, sound } = useStore()
  const world = useMemo(createWorld, [])
  const game = useRef(newGame())
  const [s, setS] = useState<Session>(() => start(problemFor(grade, 0, lang), KINDS.length))
  const sRef = useRef(s)
  sRef.current = s
  const [phase, setPhase] = useState<Phase>('intro')
  const [ready, setReady] = useState(false)
  const [padsZone, setPadsZone] = useState(false)
  const [starCount, setStarCount] = useState(0)
  const [coach, setCoach] = useState<{ mood: FoxMood; text: string; hint?: string[] }>({ mood: 'wave', text: t.adv.intro })
  const amb = useRef<Ambience>(undefined)
  const startedAt = useRef(0)
  const starsRef = useRef(0)
  starsRef.current = starCount

  const kind = KINDS[Math.min(s.solved, KINDS.length - 1)]
  const isPads = PAD_KINDS.includes(kind)
  const asking = s.phase === 'ask' || s.phase === 'wrong'

  // keep the frame loop in sync with React state
  const g = game.current
  g.current = s.solved
  g.frozen = phase !== 'play'
  g.bridgeBuilt = s.solved > world.bridge.index
  g.padsCount = isPads && asking ? s.problem.choices.length : 0
  g.wrongPads = s.wrong

  // test hook for automated playthroughs: open the page with ?debug
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('debug')) Object.assign(window, { __adv: { game, world, session: () => sRef.current } })
  }, [world])

  const say = useCallback((mood: FoxMood, text: string, hint?: string[]) => setCoach({ mood, text, hint }), [])

  const choose = useCallback(
    (i: number) => {
      const cur = sRef.current
      const r = answer(cur, i)
      if (r === cur) return
      setS(r)
      const gm = game.current
      if (r.phase === 'wrong' || r.phase === 'failed') {
        play(r.phase === 'failed' ? 'failed' : 'wrong')
        gm.mood = 'sad'
        setTimeout(() => (gm.mood = 'normal'), 1500)
        if (PAD_KINDS.includes(KINDS[cur.solved])) gm.knock = 0.45
        say('think', pick(t.coach.wrong), r.problem.hint)
        if (r.phase === 'failed') {
          setPhase('failed')
          trackEvent('adventure_failed', { grade, obstacle: cur.solved + 1, seconds: secondsSince(startedAt.current) })
        }
        return
      }
      play('correct')
      actions.addXp(r.gainedXp)
      gm.mood = 'happy'
      gm.hop = 0.6
      if (r.gainedHeart) setTimeout(() => play('heart'), 250)
      say('happy', `${pick(cur.wrong.length ? t.coach.afterHint : t.coach.correct)} ${r.gainedHeart ? t.coach.heart : ''}`)
      if (r.phase === 'done') {
        const st = starsFor(r.mistakes)
        actions.saveStars(levelKey(grade, 'adventure', 1), st)
        actions.addXp(levelBonus(st))
        trackEvent('adventure_complete', { grade, stars: st, mistakes: r.mistakes, collected: starsRef.current, seconds: secondsSince(startedAt.current) })
        setTimeout(() => {
          play('done')
          say('cheer', t.adv.doneText)
          setPhase('done')
        }, 2200)
        return
      }
      setTimeout(() => {
        gm.mood = 'normal'
        setS((x) => next(x, problemFor(grade, x.solved, lang)))
        setPadsZone(false)
        setPhase('play')
        say('idle', pick(t.adv.cleared))
      }, 1100)
    },
    [grade, lang, say, t],
  )

  const events: GameEvents = useMemo(
    () => ({
      onPopup: (i) => {
        setPhase('popup')
        say('idle', t.adv.blocked[KINDS[i]])
      },
      onPadZone: (inside) => {
        setPadsZone(inside)
        if (inside) say('idle', t.adv.blocked[KINDS[game.current.current]])
      },
      onPad: (i) => choose(i),
      onStar: () => {
        setStarCount((n) => n + 1)
        actions.addXp(1)
        play('chime')
      },
    }),
    [choose, say, t],
  )

  // keyboard 1-4 in the question panel
  useEffect(() => {
    if (phase !== 'popup') return
    const onKey = (e: KeyboardEvent) => {
      const k = Number(e.key)
      if (k >= 1 && k <= sRef.current.problem.choices.length) choose(k - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, choose])

  // ambience follows the sound setting; the stream gets louder near the river
  useEffect(() => amb.current?.setEnabled(sound), [sound])
  useEffect(() => {
    const id = setInterval(() => {
      const p = game.current.pos
      amb.current?.setRiver(1 - smoothstep(6, 45, world.riverDist(p.x, p.z)))
    }, 400)
    return () => {
      clearInterval(id)
      amb.current?.stop()
    }
  }, [world])

  const begin = () => {
    amb.current = createAmbience()
    amb.current.start()
    amb.current.setEnabled(sound)
    setPhase('play')
    say('idle', t.coach.start[0])
    startedAt.current = performance.now()
    trackEvent('adventure_start', { grade })
  }

  const retry = () => {
    setS((x) => next({ ...x, hearts: MAX_HEARTS }, problemFor(grade, x.solved, lang)))
    setPhase(isPads ? 'play' : 'popup')
    say('idle', t.adv.blocked[kind])
  }

  const exit = () => navigate(paths.grade(grade))

  if (!hasWebGL())
    return (
      <div className="adv-fallback">
        <Fox mood="sad" size={160} />
        <p>{t.adv.noWebgl}</p>
        <button className="btn btn-primary" onClick={exit}>
          {t.adv.exit}
        </button>
      </div>
    )

  const showQuestion = asking && (phase === 'popup' || (phase === 'play' && isPads && padsZone))
  const won = phase === 'done'

  return (
    <div className="adventure">
      <Canvas shadows="percentage" dpr={[1, 1.75]} flat camera={{ fov: 55, near: 0.1, far: 1200 }} gl={{ antialias: true }}>
        <color attach="background" args={['#cfe8f2']} />
        <fog attach="fog" args={['#e4f0ef', 60, 290]} />
        <hemisphereLight args={['#d8ecff', '#7fa456', 1.15]} />
        <ambientLight intensity={0.2} />
        <Sun game={game} />
        <Sky />
        <Terrain world={world} />
        <Water world={world} />
        <Trees world={world} />
        <Rocks world={world} />
        <Flowers world={world} />
        <Grass world={world} />
        <Landmarks world={world} />
        <Obstacles world={world} current={s.solved} pads={isPads && asking ? { choices: s.problem.choices, wrong: s.wrong, correct: false } : null} />
        <Stars world={world} collected={{ current: g.collected }} />
        <Suspense fallback={null}>
          <Player world={world} game={game} events={events} />
          <Ready onReady={() => setReady(true)} />
        </Suspense>
      </Canvas>

      <div className="adv-top">
        <button className="icon-btn" onClick={exit} aria-label={t.adv.exit} title={t.adv.exit}>
          ✕
        </button>
        <div className="adv-hearts" aria-label={`${t.ui.hearts}: ${s.hearts}`}>
          {Array.from({ length: MAX_HEARTS }, (_, i) => (
            <span key={i} className={s.gainedHeart && i === s.hearts - 1 ? 'pop' : ''}>
              {i < s.hearts ? '❤️' : '🤍'}
            </span>
          ))}
        </div>
        <div className="adv-dots" title={t.adv.obstacles}>
          {KINDS.map((_, i) => (
            <span key={i} className={i < s.solved ? 'done' : i === s.solved ? 'now' : ''} />
          ))}
        </div>
        <span className="pill">⭐ {starCount}</span>
        <button className="icon-btn" onClick={() => actions.toggleSound()} aria-label={t.ui.sound} aria-pressed={sound}>
          {sound ? '🔊' : '🔇'}
        </button>
      </div>

      {showQuestion && (
        <div className={`adv-question ${phase === 'popup' ? 'panel' : 'card'}`} role="dialog" aria-live="polite">
          <p className="prompt">
            <MathText text={s.problem.prompt} />
          </p>
          {s.problem.visual && phase === 'popup' && (
            <div className="visual">
              <VisualView v={s.problem.visual} />
            </div>
          )}
          {s.problem.expr && (
            <div className="expr">
              <MathText text={s.problem.expr} />
            </div>
          )}
          {phase === 'popup' ? (
            <div className={`choices n${s.problem.choices.length}`}>
              {s.problem.choices.map((c, i) => (
                <button key={i} className={`choice${s.wrong.includes(i) ? ' wrong' : ''}`} disabled={s.wrong.includes(i)} onClick={() => choose(i)}>
                  <span className="key">{i + 1}</span>
                  <MathText text={c} />
                </button>
              ))}
            </div>
          ) : (
            <p className="adv-step">👣 {t.adv.stepOn}</p>
          )}
        </div>
      )}
      {s.phase === 'correct' && phase === 'popup' && (
        <div className="adv-question panel solved">
          <div className="expr">
            <MathText text={s.problem.expr ? s.problem.expr.replace('□', s.problem.choices[s.problem.answer]) : s.problem.choices[s.problem.answer]} />
          </div>
        </div>
      )}

      {phase !== 'intro' && (
        <div className={`adv-coach ${coach.mood}`} aria-live="polite">
          <Fox mood={coach.mood} size={110} />
          <div className="bubble">
            <p className="bubble-title">{coach.text}</p>
            {coach.hint && (
              <ol className="hint">
                {coach.hint.map((h, i) => (
                  <li key={i}>
                    <MathText text={h} />
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}

      {phase === 'intro' && (
        <div className="overlay">
          <div className="result adv-intro">
            <Fox mood="wave" size={150} />
            <h2>{t.adv.title}</h2>
            <p>{t.adv.intro}</p>
            <ul className="adv-controls">
              {t.adv.controls.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <div className="result-actions">
              <button className="btn btn-primary btn-big" onClick={begin} disabled={!ready} autoFocus>
                {ready ? t.adv.start : t.adv.loading}
              </button>
              <button className="btn btn-ghost" onClick={exit}>
                {t.adv.exit}
              </button>
            </div>
          </div>
        </div>
      )}

      {(phase === 'failed' || won) && (
        <div className="overlay">
          <div className={`result ${won ? 'won' : 'lost'}`}>
            <Fox mood={won ? 'cheer' : 'sad'} size={160} />
            <h2>{won ? t.adv.doneTitle : t.ui.levelFailed}</h2>
            {won && (
              <div className="result-stars">
                {[1, 2, 3].map((k) => (
                  <span key={k} className={k <= starsFor(s.mistakes) ? 'on' : ''} style={{ animationDelay: `${k * 250}ms` }}>
                    ★
                  </span>
                ))}
              </div>
            )}
            <p>{won ? t.adv.doneText : t.adv.failedText}</p>
            {won && <p className="result-xp">{t.ui.earned(s.xp + starCount + levelBonus(starsFor(s.mistakes)))}</p>}
            <div className="result-actions">
              {won ? (
                <button className="btn btn-primary btn-big" onClick={() => window.location.reload()}>
                  {t.adv.playAgain}
                </button>
              ) : (
                <button className="btn btn-primary btn-big" onClick={retry} autoFocus>
                  {t.adv.continue}
                </button>
              )}
              <button className="btn btn-ghost" onClick={exit}>
                {t.adv.exit}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Ready({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady])
  return null
}

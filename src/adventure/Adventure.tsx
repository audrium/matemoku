import { Canvas } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { secondsSince, trackEvent } from '../analytics'
import { createAmbience, type Ambience } from '../audio/ambient'
import { play } from '../audio/sfx'
import { Fox, type Mood as FoxMood } from '../components/Fox'
import { MathText } from '../components/MathText'
import { VisualView } from '../components/VisualView'
import { MAX_HEARTS, answer, levelBonus, next, start, stars as starsFor, type Session } from '../game/session'
import type { GradeNo } from '../game/types'
import { pick } from '../game/util'
import { useT } from '../i18n'
import { navigate, paths } from '../router'
import { actions, levelKey, useStore } from '../storage/store'
import { AREAS, areaByN, modeOf, targetOf, type ObstacleMode } from './areas'
import type { BossFx } from './Boss'
import { Landmarks } from './Landmarks'
import { Player, Sun, newGame, type GameEvents } from './Player'
import { problemFor } from './problems'
import { Obstacles, Stars, type GroundChoices } from './Props'
import { Flowers, Grass, Rocks, Sky, Snow, Terrain, Trees, Water } from './Scenery'
import { createWorld, smoothstep } from './world'
import './adventure.css'

type Phase = 'intro' | 'play' | 'popup' | 'failed' | 'done'

/** modes whose question is a card at the top while the answers are out in the world */
const CARD_MODES: ObstacleMode[] = ['pads', 'fork', 'collect']
/** modes where a wrong answer knocks the fox back */
const KNOCK_MODES: ObstacleMode[] = ['pads', 'fork', 'collect']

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

export default function Adventure({ grade, areaN }: { grade: GradeNo; areaN: number }) {
  const t = useT()
  const { lang, sound } = useStore()
  const area = areaByN(areaN) ?? AREAS[0]
  const world = useMemo(() => createWorld(area), [area])
  const last = area.kinds.length - 1
  const game = useRef(newGame())
  const [s, setS] = useState<Session>(() => start(problemFor(grade, area, 0, lang), targetOf(area)))
  const sRef = useRef(s)
  sRef.current = s
  const [phase, setPhase] = useState<Phase>('intro')
  const [ready, setReady] = useState(false)
  const [zone, setZone] = useState(false)
  const [starCount, setStarCount] = useState(0)
  const [carrying, setCarrying] = useState(0)
  const [bossAnim, setBossAnim] = useState({ hit: 0, laugh: 0 })
  const [coach, setCoach] = useState<{ mood: FoxMood; text: string; hint?: string[] }>({ mood: 'wave', text: t.adv.areas[area.id].intro })
  const amb = useRef<Ambience>(undefined)
  const startedAt = useRef(0)
  const starsRef = useRef(0)
  starsRef.current = starCount

  const oi = Math.min(s.solved, last)
  const kind = area.kinds[oi]
  const mode = modeOf(kind)
  const asking = s.phase === 'ask' || s.phase === 'wrong'
  const problem = s.problem
  const won = phase === 'done'
  const bossName = t.adv.bosses[area.boss].name
  const bossHp = area.bossHits - Math.max(0, s.solved - last)

  // keep the frame loop in sync with React state
  const g = game.current
  g.current = oi
  g.frozen = phase !== 'play'
  g.bridgeBuilt = s.solved > world.bridge.index
  const onGround = mode === 'pads' || mode === 'fork'
  g.padsCount = onGround && asking ? problem.choices.length : 0
  g.wrongPads = s.wrong
  g.canCarry = mode === 'collect' && asking

  // test hook for automated playthroughs: open the page with ?debug
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('debug')) Object.assign(window, { __adv: { game, world, session: () => sRef.current } })
  }, [world])

  const say = useCallback((mood: FoxMood, text: string, hint?: string[]) => setCoach({ mood, text, hint }), [])

  /** what Moku says when reaching obstacle i */
  const blockedText = useCallback(
    (i: number) => {
      const k = area.kinds[i]
      if (k === 'bridge') return t.adv.crossing[area.id]
      if (k === 'boss') return `${t.adv.bosses[area.boss].intro} ${t.adv.bossMeet(t.adv.bosses[area.boss].name, area.bossHits)}`
      return t.adv.blocked[k]
    },
    [area, t],
  )

  const choose = useCallback(
    (i: number) => {
      const cur = sRef.current
      const m = modeOf(area.kinds[Math.min(cur.solved, last)])
      const gm = game.current
      const r = answer(cur, i)
      if (r === cur) return
      if (r.phase === 'wrong' || r.phase === 'failed') {
        play(r.phase === 'failed' ? 'failed' : 'wrong')
        gm.mood = 'sad'
        setTimeout(() => (gm.mood = 'normal'), 1500)
        if (KNOCK_MODES.includes(m)) gm.knock = 0.45
        if (m === 'boss') setBossAnim((b) => ({ ...b, laugh: b.laugh + 1 }))
        let after = r
        if (m === 'collect') {
          // items go back to the ground; any count may be tried again
          gm.carried.clear()
          setCarrying(0)
          after = { ...r, wrong: [] }
        }
        setS(after)
        say('think', m === 'collect' ? t.adv.collectWrong(i) : pick(t.coach.wrong), r.problem.hint)
        if (r.phase === 'failed') {
          setPhase('failed')
          trackEvent('adventure_failed', { grade, area: area.n, obstacle: Math.min(cur.solved, last) + 1, seconds: secondsSince(startedAt.current) })
        }
        return
      }
      setS(r)
      play('correct')
      actions.addXp(r.gainedXp)
      gm.mood = 'happy'
      gm.hop = 0.6
      if (r.gainedHeart) setTimeout(() => play('heart'), 250)
      if (m === 'boss') setBossAnim((b) => ({ ...b, hit: b.hit + 1 }))
      const praise = m === 'boss' ? pick(t.adv.bossHit) : pick(cur.wrong.length ? t.coach.afterHint : t.coach.correct)
      say('happy', `${praise} ${r.gainedHeart ? t.coach.heart : ''}`)
      if (r.phase === 'done') {
        const st = starsFor(r.mistakes)
        actions.saveStars(levelKey(grade, 'adventure', area.n), st)
        actions.addXp(levelBonus(st))
        trackEvent('adventure_complete', { grade, area: area.n, stars: st, mistakes: r.mistakes, collected: starsRef.current, seconds: secondsSince(startedAt.current) })
        setTimeout(() => say('cheer', t.adv.bossDefeated(t.adv.bosses[area.boss].name)), 1200)
        setTimeout(() => {
          play('done')
          say('cheer', t.adv.areas[area.id].done)
          setPhase('done')
        }, 3600)
        return
      }
      setTimeout(() => {
        gm.mood = 'normal'
        gm.carried.clear()
        setCarrying(0)
        setS((x) => next(x, problemFor(grade, area, Math.min(x.solved, last), lang)))
        if (m === 'boss') {
          // the boss fight goes on in the same panel
          setPhase('popup')
          return
        }
        setZone(false)
        setPhase('play')
        say('idle', pick(t.adv.cleared))
      }, 1100)
    },
    [area, grade, lang, last, say, t],
  )

  const events: GameEvents = useMemo(
    () => ({
      onPopup: (i) => {
        setPhase('popup')
        say('idle', blockedText(i))
      },
      onPadZone: (inside) => {
        setZone(inside)
        if (inside) say('idle', blockedText(game.current.current))
      },
      onPad: (i) => choose(i),
      onArrive: () => {
        const n = game.current.carried.size
        if (n === 0) say('think', t.adv.collectEmpty)
        else choose(n)
      },
      onItem: () => {
        setCarrying(game.current.carried.size)
        play('chime')
      },
      onStar: () => {
        setStarCount((n) => n + 1)
        actions.addXp(1)
        play('chime')
      },
    }),
    [blockedText, choose, say, t],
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
    amb.current = createAmbience(area.id)
    amb.current.start()
    amb.current.setEnabled(sound)
    setPhase('play')
    say('idle', t.coach.start[0])
    startedAt.current = performance.now()
    trackEvent('adventure_start', { grade, area: area.n })
  }

  const retry = () => {
    game.current.carried.clear()
    setCarrying(0)
    setS((x) => next({ ...x, hearts: MAX_HEARTS }, problemFor(grade, area, Math.min(x.solved, last), lang)))
    setPhase(mode === 'popup' || mode === 'boss' ? 'popup' : 'play')
    say('idle', blockedText(oi))
  }

  const exit = () => navigate(paths.grade(grade))
  const nextArea = areaByN(area.n + 1)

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

  const isCard = CARD_MODES.includes(mode)
  const showQuestion = asking && (phase === 'popup' || (phase === 'play' && isCard && zone))
  const ground: GroundChoices | null = onGround && asking ? { choices: problem.choices, wrong: s.wrong } : null
  const bossFx: BossFx = { name: bossName, hp: bossHp, ...bossAnim }
  const theme = area.theme
  const cardHint = mode === 'fork' ? t.adv.runThrough : mode === 'collect' ? `${t.adv.carrying}: ${area.item} × ${carrying}` : t.adv.stepOn

  return (
    <div className="adventure" style={{ background: theme.background }}>
      <Canvas shadows="percentage" dpr={[1, 1.75]} flat camera={{ fov: 55, near: 0.1, far: 1200 }} gl={{ antialias: true }}>
        <color attach="background" args={[theme.background]} />
        <fog attach="fog" args={[theme.fog, 60, 290]} />
        <hemisphereLight args={[theme.hemi.sky, theme.hemi.ground, theme.hemi.intensity]} />
        <ambientLight intensity={0.2} />
        <Sun game={game} color={theme.sun} />
        <Sky theme={theme} />
        <Terrain world={world} />
        <Water world={world} />
        <Trees world={world} />
        <Rocks world={world} />
        <Flowers world={world} />
        <Grass world={world} />
        {theme.snow && <Snow />}
        <Landmarks world={world} name={t.adv.areas[area.id].name} />
        <Obstacles world={world} current={won ? area.kinds.length : oi} ground={ground} carried={{ current: g.carried }} boss={bossFx} />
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
          {area.kinds.map((k, i) => (
            <span key={i} className={`${k === 'boss' ? 'boss ' : ''}${i < s.solved || won ? 'done' : i === oi ? 'now' : ''}`} />
          ))}
        </div>
        {mode === 'boss' && !won && phase !== 'intro' && (
          <span className="pill adv-boss" aria-label={bossName}>
            {bossName} {'💜'.repeat(Math.max(0, bossHp))}
          </span>
        )}
        <span className="pill">⭐ {starCount}</span>
        <button className="icon-btn" onClick={() => actions.toggleSound()} aria-label={t.ui.sound} aria-pressed={sound}>
          {sound ? '🔊' : '🔇'}
        </button>
      </div>

      {showQuestion && (
        <div className={`adv-question ${phase === 'popup' ? 'panel' : 'card'}${mode === 'boss' ? ' side' : ''}`} role="dialog" aria-live="polite">
          <p className="prompt">
            <MathText text={problem.prompt} />
          </p>
          {problem.visual && phase === 'popup' && (
            <div className="visual">
              <VisualView v={problem.visual} />
            </div>
          )}
          {problem.expr && (
            <div className="expr">
              <MathText text={problem.expr} />
            </div>
          )}
          {phase === 'popup' ? (
            <div className={`choices n${problem.choices.length}`}>
              {problem.choices.map((c, i) => (
                <button
                  key={i}
                  className={`choice${problem.pictures ? ' pic' : ''}${s.wrong.includes(i) ? ' wrong' : ''}`}
                  disabled={s.wrong.includes(i)}
                  onClick={() => choose(i)}
                  aria-label={problem.pictures ? String(i + 1) : undefined}
                >
                  <span className="key">{i + 1}</span>
                  {problem.pictures ? <VisualView v={problem.pictures[i]} /> : <MathText text={c} />}
                </button>
              ))}
            </div>
          ) : (
            <p className="adv-step">👣 {cardHint}</p>
          )}
        </div>
      )}
      {s.phase === 'correct' && phase === 'popup' && !problem.pictures && (
        <div className={`adv-question panel solved${mode === 'boss' ? ' side' : ''}`}>
          <div className="expr">
            <MathText text={problem.expr ? problem.expr.replace('□', problem.choices[problem.answer]) : problem.choices[problem.answer]} />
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
            <p className="adv-level">
              {t.adv.level(area.n)} · {area.icon}
            </p>
            <h2>{t.adv.areas[area.id].name}</h2>
            <p>{t.adv.areas[area.id].intro}</p>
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
            <p>{won ? t.adv.areas[area.id].done : t.adv.failedText}</p>
            {won && <p className="result-xp">{t.ui.earned(s.xp + starCount + levelBonus(starsFor(s.mistakes)))}</p>}
            <div className="result-actions">
              {won ? (
                <>
                  {nextArea && (
                    <button className="btn btn-primary btn-big" onClick={() => navigate(paths.adventure(grade, nextArea.n))} autoFocus>
                      {t.adv.nextArea} {nextArea.icon}
                    </button>
                  )}
                  <button className={`btn ${nextArea ? 'btn-ghost' : 'btn-primary btn-big'}`} onClick={() => window.location.reload()}>
                    {t.adv.playAgain}
                  </button>
                </>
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

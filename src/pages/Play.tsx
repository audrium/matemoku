import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { secondsSince, trackEvent } from '../analytics'
import { play } from '../audio/sfx'
import { Fox, type Mood } from '../components/Fox'
import { MathText } from '../components/MathText'
import { VisualView } from '../components/VisualView'
import { LEVELS, generate } from '../game/curriculum'
import { MAX_HEARTS, TARGET, answer, levelBonus, next, start, stars as starsFor, type Session } from '../game/session'
import type { GradeNo } from '../game/types'
import { pick } from '../game/util'
import { useT } from '../i18n'
import { navigate, paths } from '../router'
import { actions, levelKey, useStore } from '../storage/store'

interface Props {
  grade: GradeNo
  topicId: string
  level: number
}

export function Play({ grade, topicId, level }: Props) {
  const t = useT()
  const { lang } = useStore()
  const [s, setS] = useState<Session>(() => start(generate(grade, topicId, level, lang)))
  const continueRef = useRef<HTMLButtonElement>(null)
  const startedAt = useRef(performance.now())
  const level_ = { grade, topic: topicId, level }
  useEffect(() => {
    trackEvent('level_start', { grade, topic: topicId, level })
  }, [grade, topicId, level])
  const p = s.problem

  // switching language mid-level: re-ask the current exercise in the new language
  const firstLang = useRef(lang)
  useEffect(() => {
    if (lang === firstLang.current) return
    firstLang.current = lang
    setS((cur) => (cur.phase === 'ask' ? next(cur, generate(grade, topicId, level, lang)) : cur))
  }, [lang, grade, topicId, level])

  const choose = useCallback(
    (i: number) => {
      const r = answer(s, i)
      if (r === s) return
      setS(r)
      if (r.phase === 'wrong') play('wrong')
      if (r.phase === 'failed') {
        play('failed')
        trackEvent('level_failed', { ...level_, solved: r.solved, seconds: secondsSince(startedAt.current) })
      }
      if (r.gainedXp) actions.addXp(r.gainedXp)
      if (r.phase === 'correct') {
        play('correct')
        if (r.gainedHeart) setTimeout(() => play('heart'), 250)
      }
      if (r.phase === 'done') {
        const st = starsFor(r.mistakes)
        actions.saveStars(levelKey(grade, topicId, level), st)
        actions.addXp(levelBonus(st))
        play('done')
        trackEvent('level_complete', { ...level_, stars: st, mistakes: r.mistakes, seconds: secondsSince(startedAt.current) })
      }
    },
    [s, grade, topicId, level],
  )

  const advance = useCallback(() => setS((cur) => (cur.phase === 'correct' ? next(cur, generate(grade, topicId, level, lang, cur.problem)) : cur)), [grade, topicId, level, lang])

  // after a first-try correct answer move on automatically; after a hint let the child read and press Next
  useEffect(() => {
    if (s.phase !== 'correct') return
    continueRef.current?.focus()
    if (s.gainedXp < 10) return
    const id = setTimeout(advance, s.gainedHeart ? 1600 : 1100)
    return () => clearTimeout(id)
  }, [s.phase, s.gainedXp, s.gainedHeart, advance])

  // keyboard: 1-4 pick an answer, Enter continues
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = Number(e.key)
      if (k >= 1 && k <= p.choices.length) choose(k - 1)
      if (e.key === 'Enter' && s.phase === 'correct') {
        e.preventDefault()
        advance()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [choose, advance, p.choices.length, s.phase])

  const quit = () => {
    if (s.solved === 0 || s.phase === 'done' || s.phase === 'failed' || confirm(t.ui.quitConfirm)) {
      if (s.phase !== 'done' && s.phase !== 'failed') trackEvent('level_quit', { ...level_, solved: s.solved, seconds: secondsSince(startedAt.current) })
      navigate(paths.topic(grade, topicId))
    }
  }

  // coach line stays stable for the current exercise
  const coach = useMemo(() => {
    const praise = s.wrong.length ? pick(t.coach.afterHint) : pick(t.coach.correct)
    return { start: pick(t.coach.start), ask: pick(t.coach.ask), praise, wrong: pick(t.coach.wrong) }
  }, [s.problem, s.phase, t])

  const solved = s.phase === 'correct' || s.phase === 'done'
  const mood: Mood = s.phase === 'correct' ? 'happy' : s.phase === 'wrong' ? 'think' : s.phase === 'failed' ? 'sad' : s.phase === 'done' ? 'cheer' : 'idle'
  const [title] = t.topics[topicId as keyof typeof t.topics]

  return (
    <div className={`play g${grade}`}>
      <div className="play-top">
        <button className="icon-btn close" onClick={quit} aria-label={t.ui.quit} title={t.ui.quit}>
          ✕
        </button>
        <div className="big-bar" role="progressbar" aria-valuemin={0} aria-valuemax={TARGET} aria-valuenow={s.solved}>
          <span style={{ width: `${(100 * s.solved) / TARGET}%` }} />
        </div>
        <div className="hearts" aria-label={`${t.ui.hearts}: ${s.hearts}`}>
          {Array.from({ length: MAX_HEARTS }, (_, i) => (
            <span key={i} className={`heart${i < s.hearts ? '' : ' empty'}${s.gainedHeart && i === s.hearts - 1 ? ' pop' : ''}`}>
              {i < s.hearts ? '❤️' : '🤍'}
            </span>
          ))}
        </div>
      </div>
      <div className="play-sub muted">
        {t.ui.grade(grade)} · {title} · {t.ui.level(level)}
        {s.combo >= 3 && <span className="combo">{t.coach.combo(s.combo)}</span>}
      </div>

      <section className="question" key={s.solved + p.prompt + (p.expr ?? '')}>
        <p className="prompt">
          <MathText text={p.prompt} />
        </p>
        {p.visual && (
          <div className="visual">
            <VisualView v={p.visual} />
          </div>
        )}
        {p.expr && (
          <div className={`expr${solved ? ' solved' : ''}`}>
            <MathText text={solved ? p.expr.replace('□', p.choices[p.answer]) : p.expr} />
          </div>
        )}
        <div className={`choices n${p.choices.length}`}>
          {p.choices.map((c, i) => {
            const wrong = s.wrong.includes(i)
            const right = solved && i === p.answer
            return (
              <button
                key={i}
                className={`choice${p.pictures ? ' pic' : ''}${wrong ? ' wrong' : ''}${right ? ' right' : ''}`}
                disabled={wrong || s.phase === 'correct' || s.phase === 'done' || s.phase === 'failed'}
                onClick={() => choose(i)}
                aria-label={p.pictures ? String(i + 1) : undefined}
              >
                <span className="key">{i + 1}</span>
                {p.pictures ? <VisualView v={p.pictures[i]} /> : <MathText text={c} />}
              </button>
            )
          })}
        </div>
      </section>

      <section className={`coach ${s.phase}`} aria-live="polite">
        <Fox mood={mood} size={130} className="coach-fox" />
        <div className="bubble">
          {s.phase === 'ask' && <p>{s.solved === 0 && s.wrong.length === 0 ? coach.start : coach.ask}</p>}
          {s.phase === 'wrong' && (
            <>
              <p className="bubble-title">{coach.wrong}</p>
              {/* a first line ending with ':' introduces the steps below it */}
              {p.hint.length > 1 && p.hint[0].endsWith(':') && (
                <p className="hint-head">
                  <MathText text={p.hint[0]} />
                </p>
              )}
              <ol className="hint">
                {p.hint.slice(p.hint.length > 1 && p.hint[0].endsWith(':') ? 1 : 0).map((h, i) => (
                  <li key={i}>
                    <MathText text={h} />
                  </li>
                ))}
              </ol>
              <p className="muted small">{t.ui.tryAgain} 👆</p>
            </>
          )}
          {s.phase === 'correct' && (
            <div className="bubble-row">
              <div>
                <p className="bubble-title">
                  {coach.praise} <span className="xp-pop">+{s.gainedXp}</span>
                </p>
                {s.gainedHeart && <p className="heart-msg">{t.coach.heart}</p>}
              </div>
              <button ref={continueRef} className="btn btn-primary" onClick={advance}>
                {t.ui.check} →
              </button>
            </div>
          )}
          {s.phase === 'failed' && <p>{t.coach.failed}</p>}
          {s.phase === 'done' && <p className="bubble-title">{pick(t.coach.done)}</p>}
        </div>
      </section>

      {(s.phase === 'done' || s.phase === 'failed') && (
        <Result
          s={s}
          grade={grade}
          topicId={topicId}
          level={level}
          onRestart={() => {
            startedAt.current = performance.now()
            trackEvent('level_start', { grade, topic: topicId, level })
            setS(start(generate(grade, topicId, level, lang)))
          }}
        />
      )}
    </div>
  )
}

function Result({ s, grade, topicId, level, onRestart }: { s: Session; onRestart: () => void } & Props) {
  const t = useT()
  const won = s.phase === 'done'
  const st = starsFor(s.mistakes)
  const total = s.xp + (won ? levelBonus(st) : 0)
  return (
    <div className="overlay" role="dialog" aria-modal="true">
      <div className={`result ${won ? 'won' : 'lost'}`}>
        <Fox mood={won ? 'cheer' : 'sad'} size={170} />
        <h2>{won ? t.ui.levelDone : t.ui.levelFailed}</h2>
        {won && (
          <div className="result-stars">
            {[1, 2, 3].map((k) => (
              <span key={k} className={k <= st ? 'on' : ''} style={{ animationDelay: `${k * 250}ms` }}>
                ★
              </span>
            ))}
          </div>
        )}
        {!won && <p>{t.coach.failed}</p>}
        <p className="result-xp">{t.ui.earned(total)}</p>
        <p className="muted">{t.ui.mistakes(s.mistakes)}</p>
        <div className="result-actions">
          {won && level < LEVELS && (
            <button className="btn btn-primary btn-big" onClick={() => navigate(paths.play(grade, topicId, level + 1))} autoFocus>
              {t.ui.nextLevel} →
            </button>
          )}
          <button className={`btn ${won && level < LEVELS ? 'btn-ghost' : 'btn-primary btn-big'}`} onClick={onRestart} autoFocus={!won || level === LEVELS}>
            {won ? t.ui.replay : t.ui.tryAgain}
          </button>
          <button className="btn btn-ghost" onClick={() => navigate(paths.topic(grade, topicId))}>
            {t.ui.toMap}
          </button>
        </div>
      </div>
    </div>
  )
}

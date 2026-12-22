import { Fox } from '../components/Fox'
import { LEVELS, findTopic } from '../game/curriculum'
import { isUnlocked, topicProgress } from '../game/progress'
import type { GradeNo } from '../game/types'
import { useT } from '../i18n'
import { navigate, paths } from '../router'
import { useStore } from '../storage/store'

const W = 420
const STEP = 120
const NODE = 84
const pos = (i: number) => ({ x: W / 2 + Math.sin(i * 1.25) * 70, y: 60 + i * STEP })

/** chess.com-style level path: done levels with stars, current one with Moku, locked ones grey. */
export function TopicMap({ grade, topicId }: { grade: GradeNo; topicId: string }) {
  const t = useT()
  const { stars } = useStore()
  const topic = findTopic(grade, topicId)!
  const p = topicProgress(stars, grade, topicId)
  const [title, desc] = t.topics[topicId as keyof typeof t.topics]
  const points = Array.from({ length: LEVELS + 1 }, (_, i) => pos(i))
  const height = points[LEVELS].y + 70
  const complete = p.current > LEVELS
  const playLevel = complete ? LEVELS : p.current

  return (
    <div className={`topic-map g${grade}`}>
      <div className="page-head">
        <button className="back" onClick={() => navigate(paths.grade(grade))}>
          ← {t.ui.grade(grade)}
        </button>
        <h1>
          <span className="topic-icon big">{topic.icon}</span> {title}
        </h1>
        <p className="muted">{desc}</p>
        <div className="map-stats">
          <span className="pill">{t.ui.levelsDone(p.done, LEVELS)}</span>
          <span className="pill">
            ★ {p.starSum} / {LEVELS * 3}
          </span>
        </div>
        <div className="big-bar" aria-label={t.ui.levelsDone(p.done, LEVELS)}>
          <span style={{ width: `${(100 * p.done) / LEVELS}%` }} />
        </div>
      </div>

      <div className="map" style={{ width: W, height }}>
        <svg className="map-path" width={W} height={height} aria-hidden>
          <path d={points.map((q, i) => `${i ? 'L' : 'M'} ${q.x} ${q.y}`).join(' ')} className="trail" />
          <path
            d={points
              .slice(0, Math.min(p.done, LEVELS) + 1)
              .map((q, i) => `${i ? 'L' : 'M'} ${q.x} ${q.y}`)
              .join(' ')}
            className="trail done"
          />
        </svg>
        {points.slice(0, LEVELS).map((q, i) => {
          const level = i + 1
          const open = isUnlocked(p, level)
          const s = p.stars[i]
          const state = s > 0 ? 'done' : open ? 'current' : 'locked'
          return (
            <button
              key={level}
              className={`node ${state}`}
              style={{ left: q.x - NODE / 2, top: q.y - NODE / 2, width: NODE, height: NODE }}
              disabled={!open}
              title={open ? t.ui.level(level) : t.ui.locked}
              onClick={() => navigate(paths.play(grade, topicId, level))}
            >
              <span className="node-label">{state === 'locked' ? '🔒' : level}</span>
              {s > 0 && (
                <span className="node-stars">
                  {[1, 2, 3].map((k) => (
                    <span key={k} className={k <= s ? 'on' : ''}>
                      ★
                    </span>
                  ))}
                </span>
              )}
            </button>
          )
        })}
        <div className={`node trophy${complete ? ' won' : ''}`} style={{ left: points[LEVELS].x - NODE / 2, top: points[LEVELS].y - NODE / 2, width: NODE, height: NODE }} title={t.ui.treasure}>
          {complete ? '🏆' : '🎁'}
        </div>
        {(() => {
          const q = points[complete ? LEVELS : p.current - 1]
          // stand on the outer side of the winding path
          const right = q.x >= W / 2
          return <Fox mood={complete ? 'cheer' : 'idle'} size={110} className="map-fox" style={{ left: right ? q.x + NODE / 2 - 8 : q.x - NODE / 2 - 102, top: q.y - 70 }} />
        })()}
      </div>

      <div className="map-cta">
        <button className="btn btn-primary btn-big" onClick={() => navigate(paths.play(grade, topicId, playLevel))}>
          {complete ? t.ui.replay : t.ui.playLevel(playLevel)}
        </button>
      </div>
    </div>
  )
}

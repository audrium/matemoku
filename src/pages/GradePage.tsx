import { GRADES, LEVELS } from '../game/curriculum'
import { topicProgress } from '../game/progress'
import type { GradeNo } from '../game/types'
import { useT } from '../i18n'
import { navigate, paths } from '../router'
import { levelKey, useStore } from '../storage/store'

export function GradePage({ grade }: { grade: GradeNo }) {
  const t = useT()
  const { stars } = useStore()
  // mixed practice first: it is the quick "just play" option
  const topics = [...GRADES[grade]].sort((a, b) => Number(b.id === 'mix') - Number(a.id === 'mix'))
  return (
    <div className={`grade-page g${grade}`}>
      <div className="page-head">
        <button className="back" onClick={() => navigate(paths.home())}>
          ← {t.ui.back}
        </button>
        <h1>
          <span className="grade-badge">{grade}</span> {t.ui.grade(grade)}
        </h1>
        <p className="muted">{t.ui.gradeRange[grade - 1]}</p>
      </div>
      <div className="topics">
        <button
          className="topic-card adventure-card"
          style={{ backgroundImage: `linear-gradient(90deg, #1d5f8fd9, #1d5f8f40 55%, transparent), url(${import.meta.env.BASE_URL}adventure-card.jpg)` }}
          onClick={() => navigate(`g/${grade}/adventure`)}
        >
          <span className="topic-icon">🦊</span>
          <span className="topic-text">
            <strong>
              {t.adv.title} <span className="badge-3d">3D</span>
            </strong>
            <span className="muted">{t.adv.cardDesc}</span>
            <span className="topic-meta">{'★'.repeat(stars[levelKey(grade, 'adventure', 1)] ?? 0) || '☆☆☆'}</span>
          </span>
        </button>
        {topics.map((topic) => {
          const p = topicProgress(stars, grade, topic.id)
          const [title, desc] = t.topics[topic.id as keyof typeof t.topics]
          return (
            <button key={topic.id} className={`topic-card${topic.id === 'mix' ? ' mix' : ''}${p.done === LEVELS ? ' complete' : ''}`} onClick={() => navigate(paths.topic(grade, topic.id))}>
              <span className="topic-icon">{topic.icon}</span>
              <span className="topic-text">
                <strong>{title}</strong>
                <span className="muted">{desc}</span>
                <span className="mini-bar">
                  <span style={{ width: `${(100 * p.done) / LEVELS}%` }} />
                </span>
                <span className="topic-meta">
                  {t.ui.levelsDone(p.done, LEVELS)} · ★ {p.starSum}/{LEVELS * 3}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

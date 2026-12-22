import { Fox } from '../components/Fox'
import { gradeProgress } from '../game/progress'
import type { GradeNo } from '../game/types'
import { useT } from '../i18n'
import { navigate, paths } from '../router'
import { actions, useStore } from '../storage/store'

const GRADE_NOS: GradeNo[] = [1, 2, 3, 4]

export function Home() {
  const t = useT()
  const { stars } = useStore()
  return (
    <div className="home">
      <section className="hero">
        <div className="hero-text">
          <h1>{t.ui.tagline}</h1>
          <p>{t.ui.intro}</p>
        </div>
        <Fox mood="wave" size={220} className="hero-fox" />
      </section>

      <h2 className="section-title">{t.ui.chooseGrade}</h2>
      <div className="grades">
        {GRADE_NOS.map((g) => {
          const p = gradeProgress(stars, g)
          return (
            <button key={g} className={`grade-card g${g}`} onClick={() => navigate(paths.grade(g))}>
              <span className="grade-no">{g}</span>
              <span className="grade-name">{t.ui.grade(g)}</span>
              <span className="grade-range">{t.ui.gradeRange[g - 1]}</span>
              <span className="grade-stars">
                ★ {p.starSum} / {p.maxStars}
              </span>
              <span className="mini-bar">
                <span style={{ width: `${(100 * p.starSum) / p.maxStars}%` }} />
              </span>
            </button>
          )
        })}
      </div>

      <section className="features">
        {t.ui.features.map(([icon, title, text]) => (
          <div className="feature" key={title}>
            <span className="feature-icon">{icon}</span>
            <strong>{title}</strong>
            <span>{text}</span>
          </div>
        ))}
      </section>

      <footer className="footer">
        <span>{t.ui.footer}</span>
        <button
          className="link-btn"
          onClick={() => {
            if (confirm(t.ui.resetConfirm)) actions.reset()
          }}
        >
          {t.ui.resetProgress}
        </button>
      </footer>
    </div>
  )
}

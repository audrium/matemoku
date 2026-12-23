import { trackEvent } from '../analytics'
import { play } from '../audio/sfx'
import { useT } from '../i18n'
import { navigate, paths } from '../router'
import { actions, liveStreak, useStore } from '../storage/store'

const asset = (p: string) => `${import.meta.env.BASE_URL}${p}`

export function Header() {
  const s = useStore()
  const t = useT()
  const streak = liveStreak(s)
  return (
    <header className="header">
      <a
        className="brand"
        href="#/"
        onClick={(e) => {
          e.preventDefault()
          navigate(paths.home())
        }}
      >
        <img src={asset('logo.png')} alt="MateMoku" />
      </a>
      <div className="header-stats">
        <span className="pill pill-xp" title={t.ui.xp}>
          ⭐ {s.xp} <small>{t.ui.xp}</small>
        </span>
        <span className={`pill pill-streak${streak ? '' : ' off'}`} title={t.ui.streakDays(streak)}>
          🔥 {streak}
        </span>
        <div className="lang" role="group" aria-label={t.ui.language}>
          {(['lt', 'en'] as const).map((l) => (
            <button key={l} className={s.lang === l ? 'on' : ''} onClick={() => {
              if (l !== s.lang) trackEvent('language', { lang: l })
              actions.setLang(l)
            }} aria-pressed={s.lang === l}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
        <button
          className="icon-btn"
          onClick={() => {
            actions.toggleSound()
            play('click')
          }}
          aria-label={t.ui.sound}
          aria-pressed={s.sound}
          title={t.ui.sound}
        >
          {s.sound ? '🔊' : '🔇'}
        </button>
      </div>
    </header>
  )
}

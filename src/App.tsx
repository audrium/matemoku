import { Suspense, lazy, useEffect } from 'react'
import { GRADES, findTopic } from './game/curriculum'
import type { GradeNo } from './game/types'
import { Header } from './components/Header'
import { GradePage } from './pages/GradePage'
import { Home } from './pages/Home'
import { Play } from './pages/Play'
import { TopicMap } from './pages/TopicMap'
import { trackPage } from './analytics'
import { useRoute } from './router'
import { useStore } from './storage/store'

const isGrade = (g: number): g is GradeNo => g in GRADES

// the 3D adventure (three.js) loads only when opened
const Adventure = lazy(() => import('./adventure/Adventure'))

export function App() {
  const route = useRoute()
  const { lang } = useStore()
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  useEffect(trackPage, [route])

  const adv = route.match(/^g\/(\d)\/adventure$/)
  if (adv && isGrade(Number(adv[1])))
    return (
      <Suspense fallback={<div className="adv-fallback">…</div>}>
        <Adventure grade={Number(adv[1]) as GradeNo} />
      </Suspense>
    )

  // routes: g/:grade[/t/:topic[/l/:level]]
  const m = route.match(/^g\/(\d)(?:\/t\/(\w+)(?:\/l\/(\d))?)?$/)
  const grade = m ? Number(m[1]) : 0
  const topic = m?.[2]
  const level = m?.[3] ? Number(m[3]) : 0

  if (m && isGrade(grade) && topic && findTopic(grade, topic) && level >= 1 && level <= 5)
    return <Play key={route} grade={grade} topicId={topic} level={level} />

  let page = <Home />
  if (m && isGrade(grade)) page = topic && findTopic(grade, topic) ? <TopicMap grade={grade} topicId={topic} /> : <GradePage grade={grade} />

  return (
    <div className="app">
      <Header />
      <main className="page">{page}</main>
    </div>
  )
}

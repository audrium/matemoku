/** Minimal hash router: works on any static host without server rewrites. */
import { useSyncExternalStore } from 'react'

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export const useRoute = () => useSyncExternalStore(subscribe, () => window.location.hash.replace(/^#\/?/, ''))

export function navigate(path: string) {
  window.location.hash = `/${path}`
  window.scrollTo(0, 0)
}

export const paths = {
  home: () => '',
  grade: (g: number) => `g/${g}`,
  topic: (g: number, t: string) => `g/${g}/t/${t}`,
  play: (g: number, t: string, l: number) => `g/${g}/t/${t}/l/${l}`,
  adventure: (g: number, area: number) => `g/${g}/adventure/${area}`,
}

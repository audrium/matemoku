/**
 * Anonymous, cookieless usage stats via Umami Cloud (script tag in index.html, only active on matemoku.lt).
 * All calls are no-ops when the script is missing or blocked.
 */
type Data = Record<string, string | number | boolean>
interface Umami {
  track(event?: string | ((payload: Record<string, unknown>) => Record<string, unknown>), data?: Data): void
}

const umami = () => (window as unknown as { umami?: Umami }).umami

// app routes live in the hash; report them as clean paths (/g/2/t/add20) instead of '/#/g/2/...'
const currentPath = () => `/${window.location.hash.replace(/^#\/?/, '')}`

export function trackPage() {
  umami()?.track((payload) => ({ ...payload, url: currentPath(), title: document.title }))
}

export function trackEvent(name: string, data?: Data) {
  umami()?.track((payload) => ({ ...payload, url: currentPath(), name, data }))
}

/** Seconds since `start` (performance.now() timestamp), rounded. */
export const secondsSince = (start: number) => Math.round((performance.now() - start) / 1000)

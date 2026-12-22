import type { CSSProperties } from 'react'

export type Mood = 'idle' | 'happy' | 'think' | 'sad' | 'wave' | 'cheer'

const MOODS: Mood[] = ['idle', 'happy', 'think', 'sad', 'wave', 'cheer']
const src = (m: Mood) => `${import.meta.env.BASE_URL}fox/${m}.webp`

// warm the cache so mood switches don't flash
if (typeof window !== 'undefined') MOODS.forEach((m) => (new Image().src = src(m)))

/** Moku the fox, rendered in Blender (see blender/render.py). */
export function Fox({ mood, size = 160, className = '', style }: { mood: Mood; size?: number; className?: string; style?: CSSProperties }) {
  return <img className={`fox ${className}`} src={src(mood)} width={size} height={size} style={style} alt="" draggable={false} />
}

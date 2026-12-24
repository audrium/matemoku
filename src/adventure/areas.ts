/**
 * The four adventure levels ("areas"). Pure data: trail shape, obstacles, boss and look.
 * Every grade can play every area; area n unlocks after area n-1 is finished.
 */

export type AreaId = 'valley' | 'winter' | 'seaside' | 'castle'
export type BossId = 'tinginys' | 'nuobodulys' | 'neziniukas' | 'uzmarsius'

export type ObstacleKind =
  // popups: a question panel opens in front of them
  | 'gate'
  | 'rock'
  | 'icewall'
  | 'crab'
  | 'portcullis'
  /** water crossing: bridge / ice bridge / pier / drawbridge depending on the area */
  | 'bridge'
  // answer stones
  | 'log'
  | 'vines'
  | 'drift'
  /** archways labelled with answers: run through the right one */
  | 'fork'
  /** magic stones with numbers: step on the smallest (or largest) one */
  | 'order'
  /** pick up exactly the answer's number of items, then bring them to the basket */
  | 'collect'
  /** the area's boss: several questions, one hit each */
  | 'boss'

export type ObstacleMode = 'popup' | 'pads' | 'fork' | 'collect' | 'boss'

export const modeOf = (k: ObstacleKind): ObstacleMode =>
  k === 'log' || k === 'vines' || k === 'drift' || k === 'order' ? 'pads' : k === 'fork' || k === 'collect' || k === 'boss' ? k : 'popup'

export interface Theme {
  /** terrain vertex colours */
  ground: { light: string; mid: string; warm: string; deep: string; path: string; bank: string }
  /** null = no grass (snow) */
  grass: { base: string; tip: string; density: number } | null
  flowers: string[] | null
  trees: 'valley' | 'winter' | 'seaside' | 'castle'
  sky: { top: string; mid: string; horizon: string }
  background: string
  fog: string
  hemi: { sky: string; ground: string; intensity: number }
  sun: string
  water: { deep: string; shallow: string; frozen: boolean }
  /** falling snow */
  snow: boolean
  /** an open sea on one side of the map */
  sea: boolean
}

export interface Area {
  id: AreaId
  n: number
  icon: string
  /** control points of the trail (x, z) */
  trail: [number, number][]
  /** obstacles in trail order; exactly one 'bridge' (where the water crosses) and the 'boss' last */
  kinds: ObstacleKind[]
  boss: BossId
  /** correct answers needed to beat the boss */
  bossHits: number
  /** question level of the first obstacle (grows to 5 along the trail) */
  levelBase: number
  /** item to collect in 'collect' obstacles */
  item: string
  theme: Theme
}

export const AREAS: Area[] = [
  {
    id: 'valley',
    n: 1,
    icon: '🦊',
    trail: [[0, -10], [0, 20], [12, 50], [-12, 85], [-4, 120], [24, 152], [30, 192], [8, 232], [-22, 266], [-20, 306], [8, 342], [16, 382], [2, 420], [0, 445]],
    kinds: ['gate', 'log', 'rock', 'vines', 'bridge', 'fork', 'collect', 'gate', 'order', 'boss'],
    boss: 'tinginys',
    bossHits: 3,
    levelBase: 1,
    item: '🍄',
    theme: {
      ground: { light: '#9fd067', mid: '#6cb047', warm: '#c9dc72', deep: '#4f9a3d', path: '#e3c08a', bank: '#dccf9c' },
      grass: { base: '#3f7f2c', tip: '#b9dd6a', density: 1 },
      flowers: ['#ffffff', '#fff6b0', '#ffc2d6', '#ffe066', '#b9d8ff', '#ffffff'],
      trees: 'valley',
      sky: { top: '#5ea9e3', mid: '#a9daf2', horizon: '#fdf0d5' },
      background: '#cfe8f2',
      fog: '#e4f0ef',
      hemi: { sky: '#d8ecff', ground: '#7fa456', intensity: 1.15 },
      sun: '#fff0d6',
      water: { deep: '#3f9ccf', shallow: '#8fd6e6', frozen: false },
      snow: false,
      sea: false,
    },
  },
  {
    id: 'winter',
    n: 2,
    icon: '❄️',
    trail: [[0, -10], [0, 22], [-14, 55], [-20, 92], [2, 124], [20, 158], [14, 196], [-10, 228], [-12, 268], [10, 302], [26, 340], [12, 380], [0, 418], [0, 445]],
    kinds: ['icewall', 'drift', 'fork', 'order', 'bridge', 'collect', 'log', 'icewall', 'drift', 'boss'],
    boss: 'nuobodulys',
    bossHits: 3,
    levelBase: 2,
    item: '🎁',
    theme: {
      // lit albedo is multiplied ~3x in full sun: keep snow well below white so shading and the path show
      ground: { light: '#d3deeb', mid: '#bfcde0', warm: '#dde6f0', deep: '#a5b8d0', path: '#8193ad', bank: '#b3c5db' },
      grass: null,
      flowers: null,
      trees: 'winter',
      sky: { top: '#7fa9d6', mid: '#c4dcef', horizon: '#f3f1f4' },
      background: '#dfeaf3',
      fog: '#e9f0f6',
      hemi: { sky: '#e6f0ff', ground: '#b9c8d8', intensity: 1.0 },
      sun: '#fff4e8',
      water: { deep: '#9cc7e3', shallow: '#dff1fa', frozen: true },
      snow: true,
      sea: false,
    },
  },
  {
    id: 'seaside',
    n: 3,
    icon: '🌊',
    trail: [[0, -10], [0, 24], [10, 58], [4, 96], [-14, 130], [-12, 168], [8, 200], [12, 240], [-4, 276], [-8, 316], [10, 350], [14, 388], [4, 420], [0, 445]],
    kinds: ['crab', 'log', 'fork', 'collect', 'bridge', 'order', 'crab', 'rock', 'log', 'boss'],
    boss: 'neziniukas',
    bossHits: 3,
    levelBase: 3,
    item: '🐚',
    theme: {
      ground: { light: '#bfd57e', mid: '#9dbd62', warm: '#e3d79a', deep: '#7fa457', path: '#f1dcaa', bank: '#f1dfae' },
      grass: { base: '#7d9a45', tip: '#e2dc8e', density: 0.45 },
      flowers: ['#ffffff', '#f7d8ff', '#ffe9a8'],
      trees: 'seaside',
      sky: { top: '#3f9fe0', mid: '#9fd8f4', horizon: '#fff4dc' },
      background: '#cdeaf6',
      fog: '#e2f2f6',
      hemi: { sky: '#dff2ff', ground: '#c9b98a', intensity: 1.2 },
      sun: '#fff3dc',
      water: { deep: '#1f8fbf', shallow: '#7fd9df', frozen: false },
      snow: false,
      sea: true,
    },
  },
  {
    id: 'castle',
    n: 4,
    icon: '🏰',
    trail: [[0, -10], [0, 20], [-12, 52], [8, 86], [18, 122], [0, 156], [-18, 190], [-14, 230], [8, 262], [20, 300], [4, 338], [-10, 374], [-4, 412], [0, 445]],
    kinds: ['gate', 'vines', 'fork', 'collect', 'bridge', 'portcullis', 'order', 'rock', 'vines', 'boss'],
    boss: 'uzmarsius',
    bossHits: 3,
    levelBase: 3,
    item: '🪙',
    theme: {
      ground: { light: '#8fc35e', mid: '#5e9e42', warm: '#b8c96a', deep: '#447f35', path: '#c9b9a0', bank: '#b7ad8c' },
      grass: { base: '#36702a', tip: '#a3cf5e', density: 0.8 },
      flowers: ['#ffffff', '#d9b3ff', '#ff9fb5', '#ffe066'],
      trees: 'castle',
      sky: { top: '#5b8fd6', mid: '#b3cfee', horizon: '#ffe2c2' },
      background: '#d3e2f0',
      fog: '#ebe6e2',
      hemi: { sky: '#e2ecff', ground: '#7b9a52', intensity: 1.1 },
      sun: '#ffe6c4',
      water: { deep: '#2f7f9e', shallow: '#78b9c4', frozen: false },
      snow: false,
      sea: false,
    },
  },
]

export const areaByN = (n: number) => AREAS.find((a) => a.n === n)

/** question level for obstacle `i` (the boss uses the last index) */
export const levelFor = (area: Area, i: number) => Math.min(5, area.levelBase + Math.floor((i * 4) / (area.kinds.length - 1)))

/** correct answers needed for the whole area: one per obstacle plus the boss hits */
export const targetOf = (area: Area) => area.kinds.length - 1 + area.bossHits

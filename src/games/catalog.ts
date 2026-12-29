import type { ControlKind, GameCategory, LifeModel, Rgb } from '../types'

export interface GamePalette {
  accent: string
  accentInk: string
  accentRgb: Rgb
  bg: Rgb
  bgHex: string
  surfaceRgb: Rgb
  danger: Rgb
  muted: Rgb
}

export interface GameCatalogEntry {
  id: string
  category: GameCategory
  lifeModel: LifeModel
  initialLives: number
  startTime?: number
  controls: ControlKind[]
  medals: [number, number, number] // bronze, silver, gold
  sprites: string[]
  thumbnail: string
  palette: GamePalette
}

export const PLAY_W = 480
export const PLAY_H = 720
export const PLAY_TOP = 72
export const PLAY_BOTTOM = 708

function hexToRgb(hex: string): Rgb {
  const h = hex.replace('#', '')
  const n = parseInt(h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export const GAME_CATALOG: Record<string, GameCatalogEntry> = {
  catch: {
    id: 'catch',
    category: 'action',
    lifeModel: 'lives',
    initialLives: 3,
    controls: ['drag', 'arrows'],
    medals: [10, 25, 45],
    sprites: ['catch-paddle', 'catch-fruit', 'catch-bomb', 'stars-star'],
    thumbnail: '/assets/v2/thumbs/catch.png',
    palette: {
      accent: '#ff6b9d',
      accentInk: '#240814',
      accentRgb: hexToRgb('#ff6b9d'),
      bg: [22, 13, 28],
      bgHex: '#160d1c',
      surfaceRgb: [38, 22, 46],
      danger: [251, 90, 110],
      muted: [188, 160, 186],
    },
  },
  tapdot: {
    id: 'tapdot',
    category: 'reflex',
    lifeModel: 'lives',
    initialLives: 3,
    controls: ['tap'],
    medals: [8, 18, 32],
    sprites: ['tapdot-target', 'tapdot-skull', 'stars-star'],
    thumbnail: '/assets/v2/thumbs/tapdot.png',
    palette: {
      accent: '#38bdf8',
      accentInk: '#04141f',
      accentRgb: hexToRgb('#38bdf8'),
      bg: [10, 18, 32],
      bgHex: '#0a1220',
      surfaceRgb: [18, 32, 54],
      danger: [251, 90, 110],
      muted: [142, 166, 194],
    },
  },
  race: {
    id: 'race',
    category: 'reflex',
    lifeModel: 'time',
    initialLives: 0,
    startTime: 12,
    controls: ['tap'],
    medals: [12, 26, 45],
    sprites: ['race-target', 'stars-star'],
    thumbnail: '/assets/v2/thumbs/race.png',
    palette: {
      accent: '#22d3ee',
      accentInk: '#04181c',
      accentRgb: hexToRgb('#22d3ee'),
      bg: [8, 20, 32],
      bgHex: '#081420',
      surfaceRgb: [16, 36, 54],
      danger: [251, 90, 110],
      muted: [130, 174, 196],
    },
  },
  dodge: {
    id: 'dodge',
    category: 'action',
    lifeModel: 'lives',
    initialLives: 3,
    controls: ['drag', 'arrows'],
    medals: [12, 28, 50],
    sprites: ['dodge-player', 'dodge-block', 'stars-star'],
    thumbnail: '/assets/v2/thumbs/dodge.png',
    palette: {
      accent: '#34d399',
      accentInk: '#052016',
      accentRgb: hexToRgb('#34d399'),
      bg: [10, 20, 20],
      bgHex: '#0a1414',
      surfaceRgb: [18, 36, 34],
      danger: [248, 92, 102],
      muted: [140, 180, 168],
    },
  },
  jump: {
    id: 'jump',
    category: 'action',
    lifeModel: 'lives',
    initialLives: 3,
    controls: ['tap', 'space', 'hold'],
    medals: [6, 15, 28],
    sprites: ['jump-player', 'jump-ground', 'stars-star'],
    thumbnail: '/assets/v2/thumbs/jump.png',
    palette: {
      accent: '#f59e0b',
      accentInk: '#1f1202',
      accentRgb: hexToRgb('#f59e0b'),
      bg: [22, 15, 16],
      bgHex: '#160f10',
      surfaceRgb: [40, 26, 22],
      danger: [244, 96, 92],
      muted: [192, 168, 150],
    },
  },
  balance: {
    id: 'balance',
    category: 'timing',
    lifeModel: 'time',
    initialLives: 0,
    startTime: 25,
    controls: ['hold', 'space'],
    medals: [8, 18, 32],
    sprites: ['balance-needle', 'balance-zone'],
    thumbnail: '/assets/v2/thumbs/balance.png',
    palette: {
      accent: '#7dd3fc',
      accentInk: '#061a26',
      accentRgb: hexToRgb('#7dd3fc'),
      bg: [13, 17, 26],
      bgHex: '#0d111a',
      surfaceRgb: [24, 32, 48],
      danger: [248, 96, 112],
      muted: [148, 168, 192],
    },
  },
  stars: {
    id: 'stars',
    category: 'reflex',
    lifeModel: 'time',
    initialLives: 0,
    startTime: 10,
    controls: ['tap'],
    medals: [10, 24, 42],
    sprites: ['stars-star', 'tapdot-skull'],
    thumbnail: '/assets/v2/thumbs/stars.png',
    palette: {
      accent: '#facc15',
      accentInk: '#1c1502',
      accentRgb: hexToRgb('#facc15'),
      bg: [11, 11, 22],
      bgHex: '#0b0b16',
      surfaceRgb: [22, 22, 42],
      danger: [248, 92, 108],
      muted: [162, 164, 196],
    },
  },
  slice: {
    id: 'slice',
    category: 'action',
    lifeModel: 'lives',
    initialLives: 3,
    controls: ['drag'],
    medals: [10, 25, 45],
    sprites: ['slice-fruit', 'catch-fruit', 'catch-bomb'],
    thumbnail: '/assets/v2/thumbs/slice.png',
    palette: {
      accent: '#f43f5e',
      accentInk: '#20050c',
      accentRgb: hexToRgb('#f43f5e'),
      bg: [24, 10, 16],
      bgHex: '#180a10',
      surfaceRgb: [44, 18, 28],
      danger: [255, 80, 100],
      muted: [192, 148, 162],
    },
  },
  stack: {
    id: 'stack',
    category: 'timing',
    lifeModel: 'lives',
    initialLives: 3,
    controls: ['tap', 'space'],
    medals: [8, 20, 35],
    sprites: [],
    thumbnail: '/assets/v2/thumbs/stack.png',
    palette: {
      accent: '#a78bfa',
      accentInk: '#140924',
      accentRgb: hexToRgb('#a78bfa'),
      bg: [15, 11, 26],
      bgHex: '#0f0b1a',
      surfaceRgb: [28, 20, 48],
      danger: [248, 92, 112],
      muted: [168, 156, 204],
    },
  },
  memory: {
    id: 'memory',
    category: 'memory',
    lifeModel: 'time',
    initialLives: 0,
    startTime: 20,
    controls: ['tap'],
    medals: [3, 6, 10],
    sprites: [],
    thumbnail: '/assets/v2/thumbs/memory.png',
    palette: {
      accent: '#2dd4bf',
      accentInk: '#041a17',
      accentRgb: hexToRgb('#2dd4bf'),
      bg: [8, 20, 22],
      bgHex: '#081416',
      surfaceRgb: [16, 36, 38],
      danger: [248, 92, 112],
      muted: [140, 182, 178],
    },
  },
  flap: {
    id: 'flap',
    category: 'timing',
    lifeModel: 'lives',
    initialLives: 3,
    controls: ['tap', 'space'],
    medals: [5, 15, 30],
    sprites: ['flap-bird'],
    thumbnail: '/assets/v2/thumbs/flap.png',
    palette: {
      accent: '#818cf8',
      accentInk: '#0a0c24',
      accentRgb: hexToRgb('#818cf8'),
      bg: [13, 17, 36],
      bgHex: '#0d1124',
      surfaceRgb: [24, 32, 62],
      danger: [248, 96, 112],
      muted: [156, 168, 208],
    },
  },
  swipe: {
    id: 'swipe',
    category: 'action',
    lifeModel: 'lives',
    initialLives: 3,
    controls: ['tap', 'drag', 'arrows'],
    medals: [12, 30, 55],
    sprites: ['swipe-car', 'swipe-barrier', 'stars-star'],
    thumbnail: '/assets/v2/thumbs/swipe.png',
    palette: {
      accent: '#fb923c',
      accentInk: '#200e02',
      accentRgb: hexToRgb('#fb923c'),
      bg: [20, 14, 14],
      bgHex: '#140e0e',
      surfaceRgb: [36, 26, 24],
      danger: [248, 86, 86],
      muted: [192, 162, 146],
    },
  },
  hold: {
    id: 'hold',
    category: 'precision',
    lifeModel: 'time',
    initialLives: 0,
    startTime: 30,
    controls: ['hold', 'space'],
    medals: [5, 12, 22],
    sprites: ['race-target', 'stars-star'],
    thumbnail: '/assets/v2/thumbs/hold.png',
    palette: {
      accent: '#e879f9',
      accentInk: '#1f0624',
      accentRgb: hexToRgb('#e879f9'),
      bg: [22, 11, 26],
      bgHex: '#160b1a',
      surfaceRgb: [40, 20, 48],
      danger: [248, 92, 112],
      muted: [194, 158, 204],
    },
  },
  snake: {
    id: 'snake',
    category: 'action',
    lifeModel: 'lives',
    initialLives: 1,
    controls: ['drag', 'arrows'],
    medals: [6, 15, 28],
    sprites: [],
    thumbnail: '/assets/v2/thumbs/snake.png',
    palette: {
      accent: '#4ade80',
      accentInk: '#052010',
      accentRgb: hexToRgb('#4ade80'),
      bg: [9, 18, 14],
      bgHex: '#09120e',
      surfaceRgb: [16, 34, 26],
      danger: [248, 92, 108],
      muted: [134, 186, 154],
    },
  },
  bricks: {
    id: 'bricks',
    category: 'precision',
    lifeModel: 'lives',
    initialLives: 3,
    controls: ['drag', 'arrows'],
    medals: [15, 35, 65],
    sprites: [],
    thumbnail: '/assets/v2/thumbs/bricks.png',
    palette: {
      accent: '#38bdf8',
      accentInk: '#041624',
      accentRgb: hexToRgb('#38bdf8'),
      bg: [11, 14, 28],
      bgHex: '#0b0e1c',
      surfaceRgb: [20, 26, 48],
      danger: [248, 92, 112],
      muted: [150, 172, 204],
    },
  },
}

export const gameIds = Object.keys(GAME_CATALOG)

export function getCatalogEntry(id: string): GameCatalogEntry {
  return GAME_CATALOG[id] ?? GAME_CATALOG.catch
}

export function getMedal(id: string, score: number): 'none' | 'bronze' | 'silver' | 'gold' {
  const [b, s, g] = getCatalogEntry(id).medals
  if (score >= g) return 'gold'
  if (score >= s) return 'silver'
  if (score >= b) return 'bronze'
  return 'none'
}

export function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export function applyAccent(el: HTMLElement | null, gameId: string | null): void {
  if (!el) return
  const entry = gameId ? GAME_CATALOG[gameId] : null
  const accent = entry?.palette.accent ?? '#f59e0b'
  const ink = entry?.palette.accentInk ?? '#1c1202'
  el.style.setProperty('--accent', accent)
  el.style.setProperty('--accent-ink', ink)
  el.style.setProperty('--accent-soft', hexToRgba(accent, 0.14))
  el.style.setProperty('--accent-border', hexToRgba(accent, 0.38))
  el.style.setProperty('--shadow-accent', `0 8px 26px ${hexToRgba(accent, 0.28)}`)
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

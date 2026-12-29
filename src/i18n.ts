export type Locale = 'en' | 'es'

const STORAGE_KEY = 'nextgame-locale'
const DEFAULT_LOCALE: Locale = 'en'

const listeners = new Set<() => void>()
let current: Locale = DEFAULT_LOCALE

function isLocale(v: string | null): v is Locale {
  return v === 'en' || v === 'es'
}

export function initLocale() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (isLocale(stored)) current = stored
  } catch {
    /* ignore */
  }
  document.documentElement.lang = current
}

export function getLocale(): Locale {
  return current
}

export function setLocale(next: Locale) {
  if (next === current) return
  current = next
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    /* ignore */
  }
  document.documentElement.lang = next
  listeners.forEach((fn) => fn())
}

export function subscribeLocale(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

const GAMES = {
  catch: {
    en: { title: 'Catch', tagline: 'Grab fruit, dodge bombs', hint: 'Drag or use ← →' },
    es: { title: 'Atrapa', tagline: 'Atrapa fruta, evita bombas', hint: 'Arrastra o usa ← →' },
  },
  tapdot: {
    en: { title: 'Tap Dot', tagline: 'Hit targets, skip red X', hint: 'Tap fast before the ring closes' },
    es: { title: 'Toca Punto', tagline: 'Toca los blancos, evita la X', hint: 'Toca antes de que cierre el aro' },
  },
  race: {
    en: { title: 'Blitz', tagline: 'Multi-target frenzy rush', hint: 'Clear targets to build frenzy' },
    es: { title: 'Ráfaga', tagline: 'Frenesí de blancos múltiples', hint: 'Acierta rápido para frenesí' },
  },
  dodge: {
    en: { title: 'Dodge', tagline: 'Weave past falling hazards', hint: 'Drag or use ← → · graze for bonus' },
    es: { title: 'Esquiva', tagline: 'Evita los peligros que caen', hint: 'Arrastra o usa ← → · roza para bonus' },
  },
  jump: {
    en: { title: 'Jump', tagline: 'Leap gaps & hover across', hint: 'Tap or Space · hold to thrust' },
    es: { title: 'Salto', tagline: 'Salta huecos y planea', hint: 'Toca o Espacio · mantén para subir' },
  },
  balance: {
    en: { title: 'Balance', tagline: 'Hold needle in the zone', hint: 'Hold click or Space to push right' },
    es: { title: 'Equilibrio', tagline: 'Mantén la aguja en la zona', hint: 'Mantén clic o Espacio para empujar' },
  },
  stars: {
    en: { title: 'Stars', tagline: 'Catch gold, skip rocks', hint: 'Tap gold stars · skip red hazards' },
    es: { title: 'Estrellas', tagline: 'Atrapa estrellas, evita rocas', hint: 'Toca las doradas · evita las rojas' },
  },
  slice: {
    en: { title: 'Slice', tagline: 'Slash arcs, dodge bombs', hint: 'Swipe through fruit for combos' },
    es: { title: 'Corte', tagline: 'Corta frutas, evita bombas', hint: 'Desliza sobre frutas para combos' },
  },
  stack: {
    en: { title: 'Tower', tagline: 'Drop slabs with precision', hint: 'Tap or Space to lock block' },
    es: { title: 'Torre', tagline: 'Apila bloques con precisión', hint: 'Toca o Espacio para fijar' },
  },
  memory: {
    en: { title: 'Memory', tagline: 'Repeat the glowing tones', hint: 'Tap pads or press 1–4 / QWAS' },
    es: { title: 'Memoria', tagline: 'Repite los tonos y luces', hint: 'Toca o usa 1–4 / QWAS' },
  },
  flap: {
    en: { title: 'Flap', tagline: 'Thread the pipe gaps', hint: 'Tap or Space to flap' },
    es: { title: 'Aleteo', tagline: 'Cruza entre las tuberías', hint: 'Toca o Espacio para volar' },
  },
  swipe: {
    en: { title: 'Lanes', tagline: 'Weave through 3 lanes', hint: 'Tap side, swipe, or ← →' },
    es: { title: 'Carriles', tagline: 'Esquiva conos en 3 carriles', hint: 'Toca lado, desliza o ← →' },
  },
  hold: {
    en: { title: 'Charge', tagline: 'Arc shots into the bullseye', hint: 'Hold to aim · release to fire' },
    es: { title: 'Carga', tagline: 'Lanza en arco al blanco', hint: 'Mantén para apuntar · suelta' },
  },
  snake: {
    en: { title: 'Snake', tagline: 'Eat apples, grow longer', hint: 'Swipe, tap side, or ← ↑ ↓ →' },
    es: { title: 'Serpiente', tagline: 'Come manzanas y crece', hint: 'Desliza, toca o usa ← ↑ ↓ →' },
  },
  bricks: {
    en: { title: 'Bricks', tagline: 'Smash waves of neon bricks', hint: 'Drag or use ← → to bounce' },
    es: { title: 'Ladrillos', tagline: 'Rompe bloques de neón', hint: 'Arrastra o usa ← →' },
  },
} as const

export type GameId = keyof typeof GAMES

const CATEGORIES = {
  all: { en: 'All', es: 'Todos' },
  fav: { en: 'Saved', es: 'Guardados' },
  reflex: { en: 'Reflex', es: 'Reflejos' },
  action: { en: 'Action', es: 'Acción' },
  timing: { en: 'Timing', es: 'Ritmo' },
  memory: { en: 'Memory', es: 'Memoria' },
  precision: { en: 'Precision', es: 'Precisión' },
} as const

const ui = {
  en: {
    tabPlay: 'Arcade',
    tabSaved: 'Saved',
    tabScores: 'Records',
    donate: 'Support',
    donateTitle: 'Support NextGame',
    donateCopy: 'Copy email',
    donateCopied: 'Copied!',
    play: 'Play',
    save: 'Save game',
    saved: 'Saved',
    remove: 'Remove',
    feedHint: 'Swipe ↑↓ for next',
    random: 'Random',
    emptySavedTitle: 'No saved games',
    emptySavedBody: 'Tap the heart on any game to pin it here for instant access.',
    emptyScoresTitle: 'No records yet',
    emptyScoresBody: 'Play a round to earn medals and track your high scores.',
    resetScores: 'Reset records',
    resetConfirm: 'Tap again to clear',
    totalScore: 'Total',
    gamesCount: '15 games',
    best: 'Best',
    newBadge: 'NEW',
    freePlay: 'Free play',
    close: 'Close',
    pause: 'Pause',
    resume: 'Resume',
    pausedTitle: 'Paused',
    restart: 'Restart',
    tapToStart: 'Tap or press Space',
    youLost: 'Game Over',
    newRecord: 'New Record!',
    score: 'Score',
    highScore: 'Best',
    maxCombo: 'Max combo',
    playAgain: 'Play Again',
    exit: 'Exit',
    mute: 'Mute audio',
    unmute: 'Unmute audio',
    watchPhase: 'WATCH',
    repeatPhase: 'REPEAT',
    levelShort: 'LV',
    roundShort: 'R',
    medalBronze: 'Bronze',
    medalSilver: 'Silver',
    medalGold: 'Gold',
    langToggle: 'Switch language',
    controls: 'Controls',
  },
  es: {
    tabPlay: 'Arcade',
    tabSaved: 'Guardados',
    tabScores: 'Récords',
    donate: 'Apoyar',
    donateTitle: 'Apoya NextGame',
    donateCopy: 'Copiar correo',
    donateCopied: '¡Copiado!',
    play: 'Jugar',
    save: 'Guardar juego',
    saved: 'Guardado',
    remove: 'Quitar',
    feedHint: 'Desliza ↑↓ para cambiar',
    random: 'Aleatorio',
    emptySavedTitle: 'Sin guardados',
    emptySavedBody: 'Toca el corazón en cualquier juego para fijarlo aquí.',
    emptyScoresTitle: 'Sin récords aún',
    emptyScoresBody: 'Juega una partida para ganar medallas y registrar puntajes.',
    resetScores: 'Borrar récords',
    resetConfirm: 'Toca de nuevo para confirmar',
    totalScore: 'Total',
    gamesCount: '15 juegos',
    best: 'Récord',
    newBadge: 'NUEVO',
    freePlay: 'Juego libre',
    close: 'Cerrar',
    pause: 'Pausa',
    resume: 'Seguir',
    pausedTitle: 'En pausa',
    restart: 'Reiniciar',
    tapToStart: 'Toca o pulsa Espacio',
    youLost: 'Fin del juego',
    newRecord: '¡Nuevo récord!',
    score: 'Puntos',
    highScore: 'Mejor',
    maxCombo: 'Combo máx',
    playAgain: 'Jugar otra vez',
    exit: 'Salir',
    mute: 'Silenciar',
    unmute: 'Activar sonido',
    watchPhase: 'OBSERVA',
    repeatPhase: 'REPITE',
    levelShort: 'NV',
    roundShort: 'R',
    medalBronze: 'Bronce',
    medalSilver: 'Plata',
    medalGold: 'Oro',
    langToggle: 'Cambiar idioma',
    controls: 'Controles',
  },
} as const

export type UiKey = keyof typeof ui.en

export function t(key: UiKey): string {
  return ui[current][key]
}

export function categoryLabel(key: keyof typeof CATEGORIES): string {
  return CATEGORIES[key][current]
}

export function gameTitle(id: string): string {
  const entry = GAMES[id as GameId]
  return entry ? entry[current].title : id
}

export function gameTagline(id: string): string {
  const entry = GAMES[id as GameId]
  return entry ? entry[current].tagline : ''
}

export function gameHint(id: string): string {
  const entry = GAMES[id as GameId]
  return entry ? entry[current].hint : ''
}

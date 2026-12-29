export type KaplayCtx = ReturnType<typeof import('kaplay').default>

export type Rgb = [number, number, number]

export type GameCategory = 'reflex' | 'action' | 'timing' | 'memory' | 'precision'

export type ControlKind = 'tap' | 'drag' | 'arrows' | 'space' | 'hold'

export type LifeModel = 'lives' | 'time'

export type GamePhase = 'ready' | 'playing' | 'paused' | 'over'

export interface HudSnapshot {
  lives?: number
  maxLives?: number
  time?: number
  maxTime?: number
  score: number
  level?: number
  combo?: number
  label?: string
  meter?: number // 0..1 optional fuel/charge/progress bar
  meterLabel?: string
  statusBadge?: string // e.g. WATCH / YOUR TURN
  statusTone?: 'accent' | 'danger' | 'success'
}

export interface GameSession {
  readonly tag: string
  readonly width: number
  readonly height: number
  readonly playTop: number
  readonly playBottom: number
  readonly phase: GamePhase
  readonly paused: boolean
  /** Clamped frame delta (max 1/30s) so tab-switches never break physics. */
  dt(): number
  /** Start active gameplay from 'ready'. */
  start(): void
  /** Toggle pause state. */
  setPaused(next: boolean): void
  /** Trigger brief hit-stop freeze (seconds). */
  hitStop(sec: number): void
  /** Managed one-shot timer (auto-cancelled on cleanup, paused while paused). */
  after(sec: number, fn: () => void): () => void
  /** Managed repeating timer (auto-cancelled on cleanup, paused while paused). */
  every(sec: number, fn: () => void): () => void
  /** Managed tween (auto-cancelled on cleanup, paused while paused). */
  tween(
    from: number,
    to: number,
    duration: number,
    onStep: (v: number) => void,
    onDone?: () => void,
    ease?: (t: number) => number,
  ): () => void
  /** Managed per-frame update (only runs while 'playing' and not hit-stopped). */
  onUpdate(fn: (dt: number) => void): () => void
  /** Managed per-frame idle/ambient update (runs in ready + playing, stops when paused/over). */
  onTick(fn: (dt: number) => void): () => void
  /** Managed draw callback. */
  onDraw(fn: () => void): () => void
  /** Register an arbitrary cleanup callback. */
  onCleanup(fn: () => void): void
  /** Safe shake honoring prefers-reduced-motion. */
  shake(amount: number): void
  /** Update the DOM HUD (throttled/deduped automatically). */
  hud(state: HudSnapshot): void
  /** Trigger game over safely once. */
  lose(score: number, extra?: { maxCombo?: number; bonusStat?: string }): void
  /** Cancel everything and destroy tagged entities. */
  destroy(): void
}

export interface GameCallbacks {
  onPhase: (phase: GamePhase) => void
  onHud: (state: HudSnapshot) => void
  onLose: (score: number, extra?: { maxCombo?: number; bonusStat?: string }) => void
}

export interface MiniGameDef {
  id: string
  sprites: string[]
  preload: (k: KaplayCtx) => Promise<void>
  mount: (k: KaplayCtx, session: GameSession) => void
}

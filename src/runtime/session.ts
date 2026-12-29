import type { GameCallbacks, GamePhase, GameSession, HudSnapshot, KaplayCtx } from '../types'
import { PLAY_BOTTOM, PLAY_H, PLAY_TOP, PLAY_W } from '../games/catalog'
import { sfx } from './audio'

interface TimerEntry {
  left: number
  period: number
  repeat: boolean
  active: boolean
  fn: () => void
}

interface TweenEntry {
  from: number
  to: number
  duration: number
  elapsed: number
  active: boolean
  onStep: (v: number) => void
  onDone?: () => void
  ease: (t: number) => number
}

const defaultEase = (t: number) => 1 - Math.pow(1 - t, 3)

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * Managed lifecycle wrapper for every mini-game run.
 * Cancels every timer, tween, update loop, draw hook, and entity automatically on destroy,
 * clamps delta time, handles hit-stop, pause, and ready -> playing -> over transitions.
 */
export function createGameSession(
  k: KaplayCtx,
  tag: string,
  cb: GameCallbacks,
): GameSession {
  let phase: GamePhase = 'ready'
  let destroyed = false
  let hitStopT = 0
  let lastHudKey = ''

  const timers = new Set<TimerEntry>()
  const tweens = new Set<TweenEntry>()
  const updateFns = new Set<(dt: number) => void>()
  const tickFns = new Set<(dt: number) => void>()
  const drawFns = new Set<() => void>()
  const cleanups: Array<() => void> = []

  function clampedDt() {
    return Math.min(k.dt(), 1 / 30)
  }

  function setPhase(next: GamePhase) {
    if (destroyed || phase === next) return
    phase = next
    cb.onPhase(next)
  }

  const masterUpdate = k.onUpdate(() => {
    if (destroyed || phase === 'paused' || phase === 'over') return
    const dt = clampedDt()

    if (hitStopT > 0) {
      hitStopT -= dt
      return
    }

    // Ambient idle callbacks run during both 'ready' and 'playing'
    for (const fn of [...tickFns]) {
      if (destroyed) return
      fn(dt)
    }

    if (phase !== 'playing') return

    // Managed timers
    for (const t of [...timers]) {
      if (!t.active) {
        timers.delete(t)
        continue
      }
      t.left -= dt
      if (t.left <= 0) {
        if (t.repeat) {
          t.left += t.period
          t.fn()
        } else {
          t.active = false
          timers.delete(t)
          t.fn()
        }
      }
    }

    // Managed tweens
    for (const tw of [...tweens]) {
      if (!tw.active) {
        tweens.delete(tw)
        continue
      }
      tw.elapsed += dt
      const p = Math.min(1, tw.elapsed / Math.max(0.0001, tw.duration))
      const e = tw.ease(p)
      tw.onStep(tw.from + (tw.to - tw.from) * e)
      if (p >= 1) {
        tw.active = false
        tweens.delete(tw)
        tw.onDone?.()
      }
    }

    // Game logic callbacks
    for (const fn of [...updateFns]) {
      if (destroyed || phase !== 'playing') return
      fn(dt)
    }
  })

  const masterDraw = k.onDraw(() => {
    if (destroyed) return
    for (const fn of [...drawFns]) fn()
  })

  return {
    tag,
    width: PLAY_W,
    height: PLAY_H,
    playTop: PLAY_TOP,
    playBottom: PLAY_BOTTOM,
    get phase() {
      return phase
    },
    get paused() {
      return phase === 'paused'
    },
    dt: clampedDt,
    start() {
      if (phase === 'ready') {
        sfx.start()
        setPhase('playing')
      }
    },
    setPaused(next: boolean) {
      if (destroyed || phase === 'over' || phase === 'ready') return
      setPhase(next ? 'paused' : 'playing')
    },
    hitStop(sec: number) {
      if (reducedMotion()) return
      hitStopT = Math.max(hitStopT, sec)
    },
    after(sec, fn) {
      const entry: TimerEntry = { left: sec, period: sec, repeat: false, active: true, fn }
      timers.add(entry)
      return () => {
        entry.active = false
        timers.delete(entry)
      }
    },
    every(sec, fn) {
      const entry: TimerEntry = { left: sec, period: sec, repeat: true, active: true, fn }
      timers.add(entry)
      return () => {
        entry.active = false
        timers.delete(entry)
      }
    },
    tween(from, to, duration, onStep, onDone, ease = defaultEase) {
      const entry: TweenEntry = {
        from,
        to,
        duration,
        elapsed: 0,
        active: true,
        onStep,
        onDone,
        ease,
      }
      tweens.add(entry)
      return () => {
        entry.active = false
        tweens.delete(entry)
      }
    },
    onUpdate(fn) {
      updateFns.add(fn)
      return () => updateFns.delete(fn)
    },
    onTick(fn) {
      tickFns.add(fn)
      return () => tickFns.delete(fn)
    },
    onDraw(fn) {
      drawFns.add(fn)
      return () => drawFns.delete(fn)
    },
    onCleanup(fn) {
      cleanups.push(fn)
    },
    shake(amount) {
      if (reducedMotion()) return
      k.shake(amount)
    },
    hud(state: HudSnapshot) {
      if (destroyed) return
      const key = `${state.score}|${state.lives ?? ''}|${state.time != null ? Math.ceil(state.time * 10) : ''}|${state.level ?? ''}|${state.combo ?? ''}|${state.label ?? ''}|${state.meter != null ? Math.round(state.meter * 100) : ''}|${state.statusBadge ?? ''}`
      if (key === lastHudKey) return
      lastHudKey = key
      cb.onHud(state)
    },
    lose(score, extra) {
      if (destroyed || phase === 'over') return
      phase = 'over'
      timers.clear()
      tweens.clear()
      cb.onPhase('over')
      cb.onLose(score, extra)
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      timers.clear()
      tweens.clear()
      updateFns.clear()
      tickFns.clear()
      drawFns.clear()
      masterUpdate.cancel()
      masterDraw.cancel()
      for (const fn of cleanups.splice(0)) {
        try {
          fn()
        } catch {
          /* ignore */
        }
      }
      k.destroyAll(tag)
      k.setBackground(12, 11, 10)
    },
  }
}

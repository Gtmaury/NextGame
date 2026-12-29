import type { KaplayCtx } from '../types'

export type Point = { x: number; y: number }
export type InputDevice = 'pointer' | 'keyboard'

type Fn<T extends unknown[]> = (...args: T) => void

function isChrome(target: EventTarget | null) {
  return (
    target instanceof Element &&
    !!target.closest('.hud-btn, .exit-btn, .overlay, .overlay-panel, .ready-overlay, .pause-overlay')
  )
}

function keyName(e: KeyboardEvent) {
  const k = e.key.toLowerCase()
  if (k === ' ') return 'space'
  return k
}

/**
 * Dual-mode input manager (pointer/touch + keyboard).
 * Tracks `device` so releasing an arrow key NEVER snaps a player back to the mouse cursor.
 */
export function createGameInput(k: KaplayCtx) {
  const canvas = k.canvas
  let pointerDown = false
  let hasPointer = false
  let device: InputDevice = 'pointer'
  let x = k.width() / 2
  let y = k.height() / 2
  let lastX = x
  let lastY = y

  const held = new Set<string>()
  const pressFns = new Set<Fn<[Point]>>()
  const releaseFns = new Set<Fn<[Point]>>()
  const moveFns = new Set<Fn<[Point, number, number]>>()
  const keyFns = new Set<Fn<[string]>>()

  function toGame(clientX: number, clientY: number): Point {
    const rect = canvas.getBoundingClientRect()
    const rw = rect.width || 1
    const rh = rect.height || 1
    return {
      x: Math.max(0, Math.min(k.width(), ((clientX - rect.left) / rw) * k.width())),
      y: Math.max(0, Math.min(k.height(), ((clientY - rect.top) / rh) * k.height())),
    }
  }

  function updatePos(p: Point) {
    lastX = x
    lastY = y
    x = p.x
    y = p.y
  }

  const onPointerDown = (e: PointerEvent) => {
    if (!e.isPrimary) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (isChrome(e.target)) return
    device = 'pointer'
    hasPointer = true
    pointerDown = true
    const p = toGame(e.clientX, e.clientY)
    x = p.x
    y = p.y
    lastX = p.x
    lastY = p.y
    for (const fn of pressFns) fn({ x, y })
  }

  const onPointerMove = (e: PointerEvent) => {
    if (!e.isPrimary) return
    if (e.pointerType === 'mouse' && !pointerDown && isChrome(e.target)) return
    const p = toGame(e.clientX, e.clientY)
    const dx = p.x - x
    const dy = p.y - y
    if (e.pointerType === 'mouse' && Math.hypot(dx, dy) > 1.5) {
      device = 'pointer'
      hasPointer = true
    } else if (pointerDown) {
      device = 'pointer'
      hasPointer = true
    }
    updatePos(p)
    if (pointerDown) {
      for (const fn of moveFns) fn({ x, y }, dx, dy)
    }
  }

  const onPointerUp = (e: PointerEvent) => {
    if (!e.isPrimary) return
    updatePos(toGame(e.clientX, e.clientY))
    if (!pointerDown) return
    pointerDown = false
    for (const fn of releaseFns) fn({ x, y })
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return
    if (isChrome(e.target)) return
    const key = keyName(e)
    if (
      key === 'space' ||
      key === 'enter' ||
      key === 'arrowleft' ||
      key === 'arrowright' ||
      key === 'arrowup' ||
      key === 'arrowdown'
    ) {
      e.preventDefault()
    }
    if (
      key === 'arrowleft' ||
      key === 'arrowright' ||
      key === 'arrowup' ||
      key === 'arrowdown' ||
      key === 'a' ||
      key === 'd'
    ) {
      device = 'keyboard'
    }
    held.add(key)
    for (const fn of keyFns) fn(key)
    if (key === 'space' || key === 'enter') {
      for (const fn of pressFns) fn({ x, y })
    }
  }

  const onKeyUp = (e: KeyboardEvent) => {
    const key = keyName(e)
    held.delete(key)
    if (key === 'space' || key === 'enter') {
      for (const fn of releaseFns) fn({ x, y })
    }
  }

  const onBlur = () => {
    held.clear()
    pointerDown = false
  }

  const opts: AddEventListenerOptions = { capture: true }
  window.addEventListener('pointerdown', onPointerDown, opts)
  window.addEventListener('pointermove', onPointerMove, opts)
  window.addEventListener('pointerup', onPointerUp, opts)
  window.addEventListener('pointercancel', onPointerUp, opts)
  window.addEventListener('keydown', onKeyDown, opts)
  window.addEventListener('keyup', onKeyUp, opts)
  window.addEventListener('blur', onBlur)

  return {
    pos(): Point {
      return { x, y }
    },
    delta(): Point {
      return { x: x - lastX, y: y - lastY }
    },
    get device(): InputDevice {
      return device
    },
    get hasPointer(): boolean {
      return hasPointer
    },
    isDown() {
      return pointerDown || held.has('space') || held.has('enter')
    },
    isPointerDown() {
      return pointerDown
    },
    isKeyDown(key: string) {
      return held.has(key)
    },
    onPress(fn: Fn<[Point]>) {
      pressFns.add(fn)
      return () => pressFns.delete(fn)
    },
    onRelease(fn: Fn<[Point]>) {
      releaseFns.add(fn)
      return () => releaseFns.delete(fn)
    },
    onMove(fn: Fn<[Point, number, number]>) {
      moveFns.add(fn)
      return () => moveFns.delete(fn)
    },
    onKey(fn: Fn<[string]>) {
      keyFns.add(fn)
      return () => keyFns.delete(fn)
    },
    cancel() {
      window.removeEventListener('pointerdown', onPointerDown, opts)
      window.removeEventListener('pointermove', onPointerMove, opts)
      window.removeEventListener('pointerup', onPointerUp, opts)
      window.removeEventListener('pointercancel', onPointerUp, opts)
      window.removeEventListener('keydown', onKeyDown, opts)
      window.removeEventListener('keyup', onKeyUp, opts)
      window.removeEventListener('blur', onBlur)
      pressFns.clear()
      releaseFns.clear()
      moveFns.clear()
      keyFns.clear()
      held.clear()
    },
  }
}

export function dist(a: Point, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export type GameInput = ReturnType<typeof createGameInput>

import type { GameSession, KaplayCtx, Rgb } from '../types'

/**
 * Pixel-square burst with gravity & safe lifecycle.
 */
export function spawnParticles(
  k: KaplayCtx,
  session: GameSession,
  x: number,
  y: number,
  color: Rgb,
  count = 10,
  speed = 180,
  gravity = 380,
  size = 6,
) {
  for (let i = 0; i < count; i++) {
    const ang = k.rand(0, Math.PI * 2)
    const spd = k.rand(speed * 0.4, speed)
    let vx = Math.cos(ang) * spd
    let vy = Math.sin(ang) * spd - speed * 0.25
    const s = k.rand(size * 0.7, size * 1.35)
    const p = k.add([
      k.rect(s, s),
      k.pos(x, y),
      k.anchor('center'),
      k.color(...color),
      k.opacity(1),
      k.rotate(k.rand(0, 360)),
      k.scale(1),
      k.z(28),
      'fx-part',
      session.tag,
    ])
    const life = k.rand(0.28, 0.55)
    let age = 0
    const stop = session.onTick((dt) => {
      age += dt
      if (age >= life || !p.exists()) {
        stop()
        if (p.exists()) p.destroy()
        return
      }
      vy += gravity * dt
      p.pos.x += vx * dt
      p.pos.y += vy * dt
      p.angle += 240 * dt
      const t = 1 - age / life
      p.opacity = t
      p.scale = k.vec2(t, t)
    })
  }
}

/** Expanding hollow ring ripple (safe fill: false so it never paints a solid white circle!). */
export function spawnRing(
  k: KaplayCtx,
  session: GameSession,
  x: number,
  y: number,
  color: Rgb,
  fromR = 14,
  toR = 54,
  duration = 0.28,
  lineWidth = 3,
) {
  let age = 0
  const stopDraw = session.onDraw(() => {
    const p = Math.min(1, age / duration)
    const e = 1 - Math.pow(1 - p, 3)
    const r = fromR + (toR - fromR) * e
    k.drawCircle({
      pos: k.vec2(x, y),
      radius: r,
      fill: false,
      outline: { width: lineWidth, color: k.rgb(...color), opacity: 1 - p },
    })
  })
  const stopTick = session.onTick((dt) => {
    age += dt
    if (age >= duration) {
      stopDraw()
      stopTick()
    }
  })
}

/** Floating "+1", "PERFECT!", "-2s" text popup inside the canvas. */
export function popupText(
  k: KaplayCtx,
  session: GameSession,
  x: number,
  y: number,
  text: string,
  color: Rgb,
  size = 18,
  rise = 46,
) {
  const o = k.add([
    k.text(text, { size, font: 'pixel' }),
    k.pos(Math.max(48, Math.min(session.width - 48, x)), Math.max(session.playTop + 20, y)),
    k.anchor('center'),
    k.color(...color),
    k.opacity(1),
    k.scale(0.85),
    k.z(35),
    'fx-pop',
    session.tag,
  ])
  let age = 0
  const life = 0.65
  const startY = o.pos.y
  const stop = session.onTick((dt) => {
    age += dt
    if (age >= life || !o.exists()) {
      stop()
      if (o.exists()) o.destroy()
      return
    }
    const p = age / life
    const ease = 1 - Math.pow(1 - p, 3)
    o.pos.y = startY - rise * ease
    o.opacity = p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4
    const s = p < 0.16 ? 0.8 + (p / 0.16) * 0.35 : 1.15 - Math.min(0.15, (p - 0.16) * 0.4)
    o.scale = k.vec2(s, s)
  })
}

/** Fullscreen tinted flash + shake with managed cleanup. */
export function screenFlash(
  k: KaplayCtx,
  session: GameSession,
  color: Rgb = [251, 90, 110],
  peakOpacity = 0.28,
  shakeAmount = 8,
  duration = 0.26,
) {
  if (shakeAmount > 0) session.shake(shakeAmount)
  const flash = k.add([
    k.rect(session.width, session.height),
    k.pos(0, 0),
    k.color(...color),
    k.opacity(peakOpacity),
    k.z(50),
    'fx-flash',
    session.tag,
  ])
  let age = 0
  const stop = session.onTick((dt) => {
    age += dt
    if (age >= duration || !flash.exists()) {
      stop()
      if (flash.exists()) flash.destroy()
      return
    }
    flash.opacity = peakOpacity * (1 - age / duration)
  })
}

/** Soft twinkling starfield backdrop (reusable across space/sky games). */
export function addStarfield(
  k: KaplayCtx,
  session: GameSession,
  color: Rgb = [255, 255, 255],
  count = 26,
  driftSpeed = 12,
) {
  const stars = Array.from({ length: count }, () => ({
    x: k.rand(8, session.width - 8),
    y: k.rand(0, session.height),
    r: k.rand(1.2, 2.8),
    base: k.rand(0.12, 0.42),
    phase: k.rand(0, Math.PI * 2),
    spd: driftSpeed * k.rand(0.45, 1.4),
  }))

  let t = 0
  session.onTick((dt) => {
    t += dt
    for (const s of stars) {
      s.y += s.spd * dt
      if (s.y > session.height + 6) {
        s.y = -6
        s.x = k.rand(8, session.width - 8)
      }
    }
  })

  session.onDraw(() => {
    for (const s of stars) {
      const op = Math.max(0.05, s.base + Math.sin(t * 2.5 + s.phase) * 0.14)
      k.drawRect({
        pos: k.vec2(s.x, s.y),
        width: s.r * 2,
        height: s.r * 2,
        anchor: 'center',
        color: k.rgb(...color),
        opacity: op,
      })
    }
  })
}

/** Subtle glowing radial spotlight backdrop drawn directly behind gameplay. */
export function addBackdropGlow(
  k: KaplayCtx,
  session: GameSession,
  color: Rgb,
  cx = session.width / 2,
  cy = session.height * 0.46,
  radius = 220,
  opacity = 0.09,
) {
  session.onDraw(() => {
    k.drawCircle({
      pos: k.vec2(cx, cy),
      radius,
      color: k.rgb(...color),
      opacity: opacity * 0.65,
    })
    k.drawCircle({
      pos: k.vec2(cx, cy),
      radius: radius * 0.6,
      color: k.rgb(...color),
      opacity,
    })
  })
}

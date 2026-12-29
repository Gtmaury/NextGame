import type { MiniGameDef } from '../types'
import { sfx } from '../runtime/audio'
import { loadGameSprites } from './assets'
import { getCatalogEntry } from './catalog'
import { addStarfield, popupText, screenFlash, spawnParticles, spawnRing } from './fx'
import { createGameInput } from './input'

export const game: MiniGameDef = {
  id: 'hold',
  sprites: ['race-target', 'stars-star'],
  async preload(k) {
    await loadGameSprites(k, game.id)
  },
  mount(k, session) {
    const entry = getCatalogEntry(game.id)
    const pal = entry.palette
    const W = session.width
    const H = session.height
    const MAX_TIME = entry.startTime ?? 30
    k.setBackground(...pal.bg)

    addStarfield(k, session, pal.accentRgb, 26, 8)

    const GRAVITY = 560
    const CANNON_X = 76
    const CANNON_Y = H - 156

    let score = 0
    let combo = 0
    let maxCombo = 0
    let remaining = MAX_TIME
    let charging = false
    let power = 0 // 0..1
    let chargeDir = 1
    let cooldown = 0
    let recoil = 0
    let proj: { x: number; y: number; vx: number; vy: number; trail: { x: number; y: number }[] } | null = null

    let target = {
      x: W - 92,
      y: H * 0.44,
      r: 42,
      dir: 1,
      speed: 45,
    }

    function launchVec(p: number) {
      // Predictable real parabolic arc across the screen
      const speed = 360 + p * 460
      const angle = (-62 + p * 18) * (Math.PI / 180)
      return {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
      }
    }

    function resetTarget() {
      target.x = k.rand(W * 0.62, W - 64)
      target.y = k.rand(session.playTop + 95, H - 220)
      target.r = Math.max(26, 42 - score * 0.7)
      target.dir = k.rand(0, 1) < 0.5 ? 1 : -1
      target.speed = Math.min(135, 38 + score * 5.5)
    }

    function emitHud() {
      session.hud({
        score,
        combo,
        level: 1 + Math.floor(score / 4),
        time: remaining,
        maxTime: MAX_TIME,
      })
    }

    session.onDraw(() => {
      // Ground ledge
      k.drawRect({
        pos: k.vec2(0, CANNON_Y + 26),
        width: W,
        height: H - CANNON_Y,
        color: k.rgb(34, 18, 44),
        outline: { width: 3, color: k.rgb(...pal.accentRgb), opacity: 0.45 },
      })

      // Dotted aiming trajectory preview while charging!
      const previewPower = charging ? power : 0.48
      const { vx, vy } = launchVec(previewPower)
      const dots = charging ? 16 : 8
      for (let i = 1; i <= dots; i++) {
        const tt = i * 0.065
        const px = CANNON_X + vx * tt
        const py = CANNON_Y + vy * tt + 0.5 * GRAVITY * tt * tt
        if (px > W + 10 || py > H) break
        k.drawCircle({
          pos: k.vec2(px, py),
          radius: charging ? 4.5 - i * 0.14 : 3,
          color: k.rgb(...pal.accentRgb),
          opacity: charging ? Math.max(0.18, 0.9 - i * 0.045) : 0.25,
        })
      }

      // Target bullseye rings
      k.drawCircle({
        pos: k.vec2(target.x, target.y),
        radius: target.r,
        color: k.rgb(244, 63, 94),
        outline: { width: 3, color: k.rgb(255, 255, 255) },
      })
      k.drawCircle({
        pos: k.vec2(target.x, target.y),
        radius: target.r * 0.65,
        color: k.rgb(255, 255, 255),
      })
      k.drawCircle({
        pos: k.vec2(target.x, target.y),
        radius: target.r * 0.34,
        color: k.rgb(250, 204, 21),
      })

      // Cannon barrel tilted with power
      const barrelAngle = -62 + previewPower * 18
      const kickX = -Math.cos((barrelAngle * Math.PI) / 180) * recoil * 14
      const kickY = -Math.sin((barrelAngle * Math.PI) / 180) * recoil * 14
      k.drawRect({
        pos: k.vec2(CANNON_X + kickX, CANNON_Y + kickY),
        width: 54,
        height: 24,
        radius: 6,
        anchor: 'left',
        angle: barrelAngle,
        color: k.rgb(220, 224, 236),
        outline: { width: 3, color: k.rgb(20, 10, 26) },
      })
      // Cannon base
      k.drawCircle({
        pos: k.vec2(CANNON_X, CANNON_Y + 6),
        radius: 22,
        color: k.rgb(...pal.accentRgb),
        outline: { width: 3, color: k.rgb(20, 10, 26) },
      })
      k.drawCircle({
        pos: k.vec2(CANNON_X, CANNON_Y + 14),
        radius: 10,
        color: k.rgb(60, 44, 72),
        outline: { width: 2, color: k.rgb(255, 255, 255) },
      })

      // Crisp horizontal power bar at bottom (no stretched radius!)
      const barW = 240
      const bx = W / 2
      const by = H - 68
      k.drawRect({
        pos: k.vec2(bx, by),
        width: barW + 8,
        height: 22,
        radius: 11,
        anchor: 'center',
        color: k.rgb(18, 12, 24),
        outline: { width: 2, color: k.rgb(...pal.accentRgb) },
      })
      if (charging || power > 0.01) {
        const fw = Math.max(8, previewPower * barW)
        k.drawRect({
          pos: k.vec2(bx - barW / 2, by),
          width: fw,
          height: 14,
          radius: 7,
          anchor: 'left',
          color: k.rgb(...pal.accentRgb),
        })
      }

      // Active projectile & trail
      if (proj) {
        for (let i = 0; i < proj.trail.length; i++) {
          const tp = proj.trail[i]
          const r = 3 + (i / proj.trail.length) * 6
          k.drawCircle({
            pos: k.vec2(tp.x, tp.y),
            radius: r,
            color: k.rgb(...pal.accentRgb),
            opacity: (i / proj.trail.length) * 0.55,
          })
        }
        k.drawCircle({
          pos: k.vec2(proj.x, proj.y),
          radius: 12,
          color: k.rgb(255, 240, 120),
          outline: { width: 3, color: k.rgb(...pal.accentRgb) },
        })
      }
    })

    function fire() {
      if (proj || cooldown > 0 || session.phase !== 'playing') return
      const pwr = Math.max(0.08, Math.min(1, power))
      const { vx, vy } = launchVec(pwr)
      proj = { x: CANNON_X + 26, y: CANNON_Y - 12, vx, vy, trail: [] }
      recoil = 1
      sfx.fire()
      spawnParticles(k, session, CANNON_X + 24, CANNON_Y - 12, [255, 230, 120], 8, 160, 180, 5)
    }

    session.onTick((dt) => {
      recoil = Math.max(0, recoil - dt * 5)
      if (session.phase === 'ready') {
        target.y += target.dir * 30 * dt
        if (target.y < session.playTop + 95) target.dir = 1
        if (target.y > H - 220) target.dir = -1
      }
    })

    session.onUpdate((dt) => {
      remaining -= dt
      if (remaining <= 0) {
        remaining = 0
        emitHud()
        session.lose(score, { maxCombo })
        return
      }
      if (cooldown > 0) cooldown -= dt

      target.y += target.dir * target.speed * dt
      if (target.y < session.playTop + 76) {
        target.y = session.playTop + 76
        target.dir = 1
      } else if (target.y > H - 205) {
        target.y = H - 205
        target.dir = -1
      }

      if (charging && !proj) {
        power += chargeDir * dt * 1.15
        if (power >= 1) {
          power = 1
          chargeDir = -1
        } else if (power <= 0.05) {
          power = 0.05
          chargeDir = 1
        }
      }

      if (proj) {
        proj.trail.push({ x: proj.x, y: proj.y })
        if (proj.trail.length > 12) proj.trail.shift()
        proj.vy += GRAVITY * dt
        proj.x += proj.vx * dt
        proj.y += proj.vy * dt

        const d = Math.hypot(proj.x - target.x, proj.y - target.y)
        if (d <= target.r + 12) {
          const bullseye = d <= target.r * 0.42
          const pts = bullseye ? 2 : 1
          const bonusT = bullseye ? 2.4 : 1.5
          score += pts
          combo++
          maxCombo = Math.max(maxCombo, combo)
          remaining = Math.min(MAX_TIME, remaining + bonusT)
          spawnParticles(
            k,
            session,
            target.x,
            target.y,
            bullseye ? [250, 204, 21] : pal.accentRgb,
            bullseye ? 20 : 12,
            240,
            260,
            7,
          )
          spawnRing(k, session, target.x, target.y, bullseye ? [250, 204, 21] : [255, 255, 255], 16, 72, 0.3, 4)
          popupText(
            k,
            session,
            target.x,
            target.y - 24,
            bullseye ? `BULLSEYE! +${pts}` : `+${pts}`,
            bullseye ? [250, 204, 21] : [255, 255, 255],
            bullseye ? 17 : 18,
          )
          if (bullseye) {
            sfx.bonus()
            session.hitStop(0.045)
          } else {
            sfx.score(combo)
          }
          session.shake(bullseye ? 8 : 4)
          proj = null
          power = 0
          cooldown = 0.16
          resetTarget()
        } else if (proj.x > W + 40 || proj.y > H + 40 || proj.x < -40) {
          // Fair time penalty instead of frustrating instant-death on one miss!
          combo = 0
          remaining = Math.max(0, remaining - 2)
          sfx.miss()
          screenFlash(k, session, pal.danger, 0.18, 6, 0.2)
          popupText(k, session, Math.min(W - 60, Math.max(60, proj.x)), Math.min(H - 180, proj.y), '-2s', pal.danger, 18)
          proj = null
          power = 0
          cooldown = 0.2
        }
      }

      emitHud()
    })

    const input = createGameInput(k)
    input.onPress(() => {
      if (session.phase === 'ready') {
        session.start()
        return
      }
      if (session.phase !== 'playing' || proj || cooldown > 0) return
      charging = true
      power = 0.08
      chargeDir = 1
    })
    input.onRelease(() => {
      if (!charging) return
      charging = false
      fire()
    })

    session.onCleanup(() => input.cancel())
    emitHud()
  },
}

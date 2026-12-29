import type { MiniGameDef } from '../types'
import { sfx } from '../runtime/audio'
import { loadGameSprites } from './assets'
import { getCatalogEntry } from './catalog'
import { addBackdropGlow, popupText, screenFlash, spawnParticles, spawnRing } from './fx'
import { createGameInput } from './input'

export const game: MiniGameDef = {
  id: 'balance',
  sprites: ['balance-needle', 'balance-zone'],
  async preload(k) {
    await loadGameSprites(k, game.id)
  },
  mount(k, session) {
    const entry = getCatalogEntry(game.id)
    const pal = entry.palette
    const W = session.width
    const H = session.height
    const barW = 360
    const barH = 38
    const barX = W / 2
    const barY = H * 0.48
    k.setBackground(...pal.bg)

    addBackdropGlow(k, session, pal.accentRgb, barX, barY, 210, 0.09)

    let score = 0
    let combo = 0
    let maxCombo = 0
    let marker = 0 // -1..1
    let vel = 0
    let zoneCenter = 0 // -1..1
    let zoneHalf = 0.28 // synced 1:1 with drawn graphic!
    let zonePhase = 0
    let holdFill = 0 // 0..1 progress to next point
    let dangerFill = 0 // 0..1 until loss
    let gustT = 3.2
    let gustWarn = 0 // >0 shows directional warning arrow
    let gustDir = 1
    let t = 0

    const input = createGameInput(k)

    function emitHud() {
      session.hud({
        score,
        combo,
        level: 1 + Math.floor(score / 4),
        meter: Math.max(0, 1 - dangerFill),
      })
    }

    session.onDraw(() => {
      const left = barX - barW / 2
      const right = barX + barW / 2
      const inZone = Math.abs(marker - zoneCenter) <= zoneHalf

      // Circular stability halo behind track
      k.drawCircle({
        pos: k.vec2(barX, barY),
        radius: 130,
        fill: false,
        outline: {
          width: 4,
          color: inZone ? k.rgb(...pal.accentRgb) : k.rgb(...pal.danger),
          opacity: 0.14 + holdFill * 0.25,
        },
      })

      // Track background
      k.drawRect({
        pos: k.vec2(barX, barY),
        width: barW + 16,
        height: barH + 16,
        radius: 20,
        anchor: 'center',
        color: k.rgb(20, 26, 38),
        outline: {
          width: 3,
          color: inZone ? k.rgb(...pal.accentRgb) : k.rgb(...pal.danger),
          opacity: 0.65,
        },
      })

      // Tick marks along track
      for (let i = -4; i <= 4; i++) {
        const tx = barX + (i / 4) * (barW / 2 - 14)
        k.drawRect({
          pos: k.vec2(tx, barY),
          width: 2,
          height: i === 0 ? barH : barH * 0.45,
          anchor: 'center',
          color: k.rgb(120, 140, 165),
          opacity: 0.2,
        })
      }

      // Exact hitbox-synced SAFE ZONE graphic
      const zLeft = barX + Math.max(-1, zoneCenter - zoneHalf) * (barW / 2)
      const zRight = barX + Math.min(1, zoneCenter + zoneHalf) * (barW / 2)
      const zW = Math.max(12, zRight - zLeft)
      k.drawRect({
        pos: k.vec2((zLeft + zRight) / 2, barY),
        width: zW,
        height: barH,
        radius: 10,
        anchor: 'center',
        color: inZone ? k.rgb(52, 211, 153) : k.rgb(...pal.accentRgb),
        opacity: inZone ? 0.55 + holdFill * 0.35 : 0.32,
        outline: {
          width: 2.5,
          color: inZone ? k.rgb(167, 243, 208) : k.rgb(...pal.accentRgb),
        },
      })

      // Progress charge bar directly below track (shows exact progress to next +1!)
      const pY = barY + 56
      k.drawRect({
        pos: k.vec2(barX, pY),
        width: 200,
        height: 12,
        radius: 6,
        anchor: 'center',
        color: k.rgb(24, 32, 46),
        outline: { width: 2, color: k.rgb(80, 100, 128) },
      })
      if (holdFill > 0.01) {
        k.drawRect({
          pos: k.vec2(barX - 98, pY),
          width: Math.max(6, holdFill * 196),
          height: 8,
          radius: 4,
          anchor: 'left',
          color: k.rgb(52, 211, 153),
        })
      }

      // Stability / Danger bar above track
      const dY = barY - 56
      k.drawRect({
        pos: k.vec2(barX, dY),
        width: 200,
        height: 10,
        radius: 5,
        anchor: 'center',
        color: k.rgb(24, 32, 46),
      })
      const hp = Math.max(0, 1 - dangerFill)
      k.drawRect({
        pos: k.vec2(barX - 100, dY),
        width: Math.max(0, hp * 200),
        height: 10,
        radius: 5,
        anchor: 'left',
        color: hp > 0.35 ? k.rgb(...pal.accentRgb) : k.rgb(...pal.danger),
      })

      // Gust warning telegraph
      if (gustWarn > 0) {
        const ax = gustDir > 0 ? right - 26 : left + 26
        k.drawText({
          text: gustDir > 0 ? '>>>' : '<<<',
          size: 16,
          font: 'pixel',
          pos: k.vec2(ax, barY - 90),
          anchor: 'center',
          color: k.rgb(250, 204, 21),
          opacity: Math.sin(t * 24) > 0 ? 1 : 0.4,
        })
      }

      // Crisp needle marker with bounce angle
      const nx = barX + marker * (barW / 2)
      const tilt = Math.max(-18, Math.min(18, vel * 12))
      k.drawRect({
        pos: k.vec2(nx, barY),
        width: 14,
        height: barH + 26,
        radius: 6,
        anchor: 'center',
        angle: tilt,
        color: inZone ? k.rgb(255, 255, 255) : k.rgb(...pal.danger),
        outline: { width: 3, color: k.rgb(12, 16, 26) },
      })
      k.drawCircle({
        pos: k.vec2(nx, barY),
        radius: 5,
        color: inZone ? k.rgb(52, 211, 153) : k.rgb(255, 220, 220),
      })

      // Visual press hint pill at bottom
      const holding = input.isDown() && session.phase === 'playing'
      k.drawRect({
        pos: k.vec2(W / 2, H - 135),
        width: 190,
        height: 46,
        radius: 23,
        anchor: 'center',
        color: holding ? k.rgb(...pal.accentRgb) : k.rgb(26, 36, 52),
        outline: { width: 2, color: k.rgb(...pal.accentRgb) },
      })
      k.drawText({
        text: holding ? '→→→' : 'HOLD',
        size: 13,
        font: 'pixel',
        pos: k.vec2(W / 2, H - 135),
        anchor: 'center',
        color: holding ? k.rgb(8, 22, 34) : k.rgb(...pal.accentRgb),
      })
    })

    session.onTick((dt) => {
      t += dt
      if (session.phase === 'ready') {
        marker = Math.sin(t * 2.2) * 0.22
      }
    })

    session.onUpdate((dt) => {
      const pulling = input.isDown()
      const accel = pulling ? 3.9 + score * 0.05 : -3.4 - score * 0.04
      vel += accel * dt
      // Damping gives satisfying snappy control instead of floaty frustration
      vel *= Math.pow(0.08, dt)
      marker += vel * dt

      if (marker < -1) {
        marker = -1
        vel = Math.max(0, vel * -0.25)
      } else if (marker > 1) {
        marker = 1
        vel = Math.min(0, vel * -0.25)
      }

      // Zone shrinks cleanly AND graphic shrinks identically
      zoneHalf = Math.max(0.11, 0.28 - score * 0.0065)
      if (score >= 3) {
        const amp = Math.min(0.56, (score - 2) * 0.05)
        const spd = 0.85 + Math.min(1.6, score * 0.055)
        zonePhase += spd * dt
        zoneCenter = Math.sin(zonePhase) * amp
      } else {
        zoneCenter = 0
      }

      // Telegraphed wind gusts from score 6
      if (score >= 6) {
        if (gustWarn > 0) {
          gustWarn -= dt
          if (gustWarn <= 0) {
            vel += gustDir * (1.2 + Math.min(0.8, score * 0.03))
            session.shake(4)
            sfx.miss()
          }
        } else {
          gustT -= dt
          if (gustT <= 0) {
            gustDir = k.rand(0, 1) < 0.5 ? -1 : 1
            gustWarn = 0.75
            gustT = k.rand(2.4, 4.2)
          }
        }
      }

      const inZone = Math.abs(marker - zoneCenter) <= zoneHalf
      if (inZone) {
        dangerFill = Math.max(0, dangerFill - dt * 0.9)
        holdFill += dt / 0.65
        if (holdFill >= 1) {
          holdFill -= 1
          score++
          combo++
          maxCombo = Math.max(maxCombo, combo)
          const zx = barX + zoneCenter * (barW / 2)
          sfx.score(combo)
          spawnRing(k, session, zx, barY, [52, 211, 153], 20, 68, 0.28, 3)
          spawnParticles(k, session, zx, barY, [52, 211, 153], 10, 160, 260, 5)
          popupText(k, session, zx, barY - 26, '+1', [167, 243, 208], 18, 38)
        }
      } else {
        combo = 0
        holdFill = Math.max(0, holdFill - dt * 1.1)
        dangerFill += dt / 1.9
        if (dangerFill >= 1) {
          dangerFill = 1
          sfx.hit()
          screenFlash(k, session, pal.danger, 0.3, 12, 0.28)
          session.lose(score, { maxCombo })
          return
        }
      }

      emitHud()
    })

    input.onPress(() => {
      if (session.phase === 'ready') session.start()
    })

    session.onCleanup(() => input.cancel())
    emitHud()
  },
}

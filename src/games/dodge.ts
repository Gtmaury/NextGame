import type { MiniGameDef } from '../types'
import { sfx } from '../runtime/audio'
import { loadGameSprites } from './assets'
import { getCatalogEntry } from './catalog'
import { addStarfield, popupText, screenFlash, spawnParticles, spawnRing } from './fx'
import { createGameInput } from './input'

interface Telegraph {
  x: number
  timer: number
  speed: number
  vx: number
}

interface Hazard {
  x: number
  y: number
  vy: number
  vx: number
  grazed: boolean
  phase: number
  age: number
  sprite: any
}

export const game: MiniGameDef = {
  id: 'dodge',
  sprites: ['dodge-player', 'dodge-block', 'stars-star'],
  async preload(k) {
    await loadGameSprites(k, game.id)
  },
  mount(k, session) {
    const entry = getCatalogEntry(game.id)
    const pal = entry.palette
    const TAG = game.id
    const W = session.width
    const H = session.height
    const PLAYER_Y = H - 106
    const PLAYER_HALF = 24
    k.setBackground(...pal.bg)

    addStarfield(k, session, pal.accentRgb, 24, 52)

    let lives = entry.initialLives
    let score = 0
    let grazes = 0
    let invuln = 0
    let spawnT = 0.5
    let playerX = W / 2
    let lastX = W / 2
    const telegraphs: Telegraph[] = []
    const hazards: Hazard[] = []

    const player = k.add([
      k.sprite('dodge-player'),
      k.pos(playerX, PLAYER_Y),
      k.anchor('center'),
      k.scale(0.6),
      k.rotate(0),
      k.opacity(1),
      k.z(12),
      TAG,
    ])

    function emitHud() {
      session.hud({
        lives,
        maxLives: entry.initialLives,
        score,
        level: 1 + Math.floor(score / 8),
      })
    }

    function queueHazard() {
      const x = k.rand(36, W - 36)
      const speed = Math.min(590, 245 + score * 9) * k.rand(0.9, 1.18)
      // Fixed homing bug! Calculate vx from actual spawn X!
      const homing = score >= 6 && k.rand(0, 1) < Math.min(0.4, 0.14 + score * 0.008)
      const vx = homing ? Math.sign(playerX - x) * Math.min(95, 34 + score * 1.6) : 0
      telegraphs.push({ x, timer: 0.42, speed, vx })
    }

    function spawnHazard(t: Telegraph) {
      const sp = k.add([
        k.sprite('dodge-block'),
        k.pos(t.x, session.playTop - 20),
        k.anchor('center'),
        k.scale(0.62),
        k.rotate(0),
        k.z(8),
        TAG,
      ])
      hazards.push({
        x: t.x,
        y: session.playTop - 20,
        vy: t.speed,
        vx: t.vx,
        grazed: false,
        phase: k.rand(0, Math.PI * 2),
        age: 0,
        sprite: sp,
      })
    }

    // Telegraph warning chevrons at top of playfield
    session.onDraw(() => {
      for (const t of telegraphs) {
        const pulse = Math.sin(t.timer * 32) > 0 ? 1 : 0.4
        k.drawPolygon({
          pts: [
            k.vec2(t.x - 10, session.playTop + 6),
            k.vec2(t.x + 10, session.playTop + 6),
            k.vec2(t.x, session.playTop + 22),
          ],
          color: k.rgb(...pal.danger),
          opacity: pulse,
        })
      }
    })

    const input = createGameInput(k)

    session.onTick((dt) => {
      lastX = playerX
      if (input.device === 'keyboard') {
        if (input.isKeyDown('arrowleft') || input.isKeyDown('a')) playerX -= 500 * dt
        if (input.isKeyDown('arrowright') || input.isKeyDown('d')) playerX += 500 * dt
      } else if (input.hasPointer) {
        playerX += (input.pos().x - playerX) * Math.min(1, dt * 20)
      }
      playerX = Math.max(PLAYER_HALF, Math.min(W - PLAYER_HALF, playerX))
      player.pos.x = playerX
      const velX = (playerX - lastX) / Math.max(0.001, dt)
      player.angle = Math.max(-18, Math.min(18, velX * 0.032))
    })

    session.onUpdate((dt) => {
      if (invuln > 0) {
        invuln -= dt
        player.opacity = Math.sin(invuln * 28) > 0 ? 1 : 0.35
      } else {
        player.opacity = 1
      }

      spawnT -= dt
      if (spawnT <= 0) {
        queueHazard()
        if (score >= 16 && k.rand(0, 1) < 0.45) queueHazard()
        spawnT = Math.max(0.32, 0.85 - score * 0.018)
      }

      for (let i = telegraphs.length - 1; i >= 0; i--) {
        telegraphs[i].timer -= dt
        if (telegraphs[i].timer <= 0) {
          spawnHazard(telegraphs[i])
          telegraphs.splice(i, 1)
        }
      }

      for (let i = hazards.length - 1; i >= 0; i--) {
        const h = hazards[i]
        h.age += dt
        h.y += h.vy * dt
        h.x += (h.vx + Math.sin(h.age * 3.5 + h.phase) * Math.min(48, score * 1.4)) * dt
        h.x = Math.max(24, Math.min(W - 24, h.x))
        h.sprite.pos.x = h.x
        h.sprite.pos.y = h.y
        h.sprite.angle = Math.sin(h.age * 4 + h.phase) * 12

        const d = Math.hypot(h.x - playerX, h.y - PLAYER_Y)
        if (d < 34) {
          h.sprite.destroy()
          hazards.splice(i, 1)
          if (invuln <= 0) {
            lives--
            invuln = 0.95
            sfx.hit()
            screenFlash(k, session, pal.danger, 0.34, 12, 0.3)
            spawnParticles(k, session, h.x, h.y, [248, 113, 113], 16, 240, 260, 7)
            session.hitStop(0.05)
            emitHud()
            if (lives <= 0) {
              session.lose(score, { bonusStat: `${grazes} graze` })
              return
            }
          }
          continue
        }

        // Exciting near-miss graze reward!
        if (!h.grazed && d < 66 && h.y > PLAYER_Y - 12 && invuln <= 0) {
          h.grazed = true
          grazes++
          score += 2
          sfx.bonus()
          spawnRing(k, session, playerX, PLAYER_Y, pal.accentRgb, 18, 48, 0.22, 2.5)
          popupText(k, session, playerX, PLAYER_Y - 34, 'GRAZE +2', pal.accentRgb, 14, 34)
          emitHud()
        }

        if (h.y > H + 42) {
          h.sprite.destroy()
          hazards.splice(i, 1)
          score++
          emitHud()
        }
      }
    })

    input.onPress(() => {
      if (session.phase === 'ready') session.start()
    })

    session.onCleanup(() => {
      input.cancel()
      k.destroyAll(TAG)
    })

    emitHud()
  },
}

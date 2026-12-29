import type { MiniGameDef } from '../types'
import { sfx } from '../runtime/audio'
import { loadGameSprites } from './assets'
import { getCatalogEntry } from './catalog'
import { popupText, screenFlash, spawnParticles } from './fx'
import { createGameInput } from './input'

interface Pipe {
  x: number
  gapY: number
  gapH: number
  scored: boolean
}

export const game: MiniGameDef = {
  id: 'flap',
  sprites: ['flap-bird'],
  async preload(k) {
    await loadGameSprites(k, game.id)
  },
  mount(k, session) {
    const entry = getCatalogEntry(game.id)
    const pal = entry.palette
    const TAG = game.id
    const W = session.width
    const H = session.height
    const GROUND_Y = H - 68
    const CEIL_Y = session.playTop + 18
    const BIRD_X = W * 0.28
    const PIPE_W = 68
    const GRAVITY = 1040
    const FLAP_VY = -370
    k.setBackground(...pal.bg)

    let lives = entry.initialLives
    let score = 0
    let birdY = H * 0.44
    let vy = 0
    let invuln = 0
    let spawnT = 1.15
    let groundScroll = 0
    let animT = 0
    const pipes: Pipe[] = []

    const clouds = Array.from({ length: 5 }, (_, i) => ({
      x: i * 115 + k.rand(0, 30),
      y: k.rand(session.playTop + 26, 260),
      w: k.rand(54, 96),
      spd: k.rand(12, 24),
    }))

    const bird = k.add([
      k.sprite('flap-bird'),
      k.pos(BIRD_X, birdY),
      k.anchor('center'),
      k.scale(0.56),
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
        level: 1 + Math.floor(score / 6),
      })
    }

    function spawnPipe() {
      const gapH = Math.max(132, 186 - score * 2.5)
      const minCenter = CEIL_Y + gapH / 2 + 28
      const maxCenter = GROUND_Y - gapH / 2 - 28
      pipes.push({
        x: W + PIPE_W,
        gapY: k.rand(minCenter, maxCenter),
        gapH,
        scored: false,
      })
    }

    session.onDraw(() => {
      // Soft twilight sky gradient bands + parallax hills
      k.drawRect({ pos: k.vec2(0, 0), width: W, height: 220, color: k.rgb(28, 34, 72), opacity: 0.45 })
      for (const c of clouds) {
        k.drawRect({
          pos: k.vec2(c.x, c.y),
          width: c.w,
          height: 18,
          radius: 9,
          color: k.rgb(220, 228, 255),
          opacity: 0.14,
        })
      }

      // Pixel-styled pipes with crisp lip caps!
      for (const p of pipes) {
        const topH = Math.max(0, p.gapY - p.gapH / 2)
        const botY = p.gapY + p.gapH / 2
        const botH = Math.max(0, GROUND_Y - botY)

        // Top pipe shaft + lip
        k.drawRect({
          pos: k.vec2(p.x - PIPE_W / 2, 0),
          width: PIPE_W,
          height: topH,
          color: k.rgb(34, 197, 94),
          outline: { width: 3, color: k.rgb(12, 34, 20) },
        })
        k.drawRect({
          pos: k.vec2(p.x - PIPE_W / 2 + 10, 0),
          width: 10,
          height: topH,
          color: k.rgb(134, 239, 172),
          opacity: 0.55,
        })
        k.drawRect({
          pos: k.vec2(p.x - PIPE_W / 2 - 6, topH - 26),
          width: PIPE_W + 12,
          height: 26,
          radius: 4,
          color: k.rgb(22, 163, 74),
          outline: { width: 3, color: k.rgb(12, 34, 20) },
        })

        // Bottom pipe shaft + lip
        k.drawRect({
          pos: k.vec2(p.x - PIPE_W / 2, botY),
          width: PIPE_W,
          height: botH,
          color: k.rgb(34, 197, 94),
          outline: { width: 3, color: k.rgb(12, 34, 20) },
        })
        k.drawRect({
          pos: k.vec2(p.x - PIPE_W / 2 + 10, botY),
          width: 10,
          height: botH,
          color: k.rgb(134, 239, 172),
          opacity: 0.55,
        })
        k.drawRect({
          pos: k.vec2(p.x - PIPE_W / 2 - 6, botY),
          width: PIPE_W + 12,
          height: 26,
          radius: 4,
          color: k.rgb(22, 163, 74),
          outline: { width: 3, color: k.rgb(12, 34, 20) },
        })
      }

      // Scrolling tiled ground strip
      k.drawRect({
        pos: k.vec2(0, GROUND_Y),
        width: W,
        height: H - GROUND_Y,
        color: k.rgb(92, 62, 42),
      })
      k.drawRect({
        pos: k.vec2(0, GROUND_Y),
        width: W,
        height: 16,
        color: k.rgb(132, 204, 22),
        outline: { width: 2, color: k.rgb(20, 32, 14) },
      })
      const step = 36
      for (let x = -(groundScroll % step); x < W + step; x += step) {
        k.drawRect({
          pos: k.vec2(x, GROUND_Y + 3),
          width: 14,
          height: 10,
          color: k.rgb(163, 230, 53),
          opacity: 0.65,
        })
      }
    })

    function takeHit(bounceDir = 0) {
      if (invuln > 0) return
      lives--
      invuln = 1.05
      sfx.hit()
      screenFlash(k, session, pal.danger, 0.28, 10, 0.26)
      spawnParticles(k, session, BIRD_X, birdY, [250, 204, 21], 10, 170, 260, 5)
      if (bounceDir !== 0) vy = bounceDir * 240
      else vy = -180 // Safe hop up instead of getting pinned!
      emitHud()
      if (lives <= 0) {
        session.lose(score)
      }
    }

    function flap() {
      vy = FLAP_VY
      sfx.flap()
      bird.scale = k.vec2(0.62, 0.5)
      spawnParticles(k, session, BIRD_X - 18, birdY + 6, [224, 231, 255], 3, 70, 120, 4)
    }

    session.onTick((dt) => {
      animT += dt
      const spd = session.phase === 'playing' ? Math.min(280, 165 + score * 5.5) : 65
      groundScroll += spd * dt
      for (const c of clouds) {
        c.x -= c.spd * dt
        if (c.x + c.w < -20) c.x = W + 20
      }
      if (session.phase === 'ready') {
        birdY = H * 0.44 + Math.sin(animT * 5) * 10
        bird.pos.y = birdY
        bird.angle = Math.sin(animT * 5) * 8
      }
    })

    session.onUpdate((dt) => {
      const spd = Math.min(280, 165 + score * 5.5)
      vy += GRAVITY * dt
      vy = Math.min(vy, 640)
      birdY += vy * dt

      // Ease squash back to crisp sprite scale
      bird.scale.x += (0.56 - bird.scale.x) * Math.min(1, dt * 10)
      bird.scale.y += (0.56 - bird.scale.y) * Math.min(1, dt * 10)
      bird.pos.y = birdY
      bird.angle = Math.max(-28, Math.min(60, vy * 0.11))

      if (invuln > 0) {
        invuln -= dt
        bird.opacity = Math.sin(invuln * 26) > 0 ? 1 : 0.35
      } else {
        bird.opacity = 1
      }

      if (birdY < CEIL_Y) {
        birdY = CEIL_Y
        takeHit(1)
      } else if (birdY > GROUND_Y - 18) {
        birdY = GROUND_Y - 18
        takeHit(-1)
      }

      spawnT -= dt
      if (spawnT <= 0) {
        spawnPipe()
        spawnT = Math.max(1.25, 1.9 - score * 0.025)
      }

      const hitR = 16 // Forgiving circular bird hitbox
      for (let i = pipes.length - 1; i >= 0; i--) {
        const p = pipes[i]
        p.x -= spd * dt

        if (!p.scored && p.x + PIPE_W / 2 < BIRD_X) {
          p.scored = true
          score++
          sfx.score(1)
          popupText(k, session, BIRD_X + 20, birdY - 26, '+1', [224, 231, 255], 17, 36)
          emitHud()
        }

        // Fair circular-vs-rect collision
        const inX = BIRD_X + hitR > p.x - PIPE_W / 2 && BIRD_X - hitR < p.x + PIPE_W / 2
        if (inX) {
          const hitTop = birdY - hitR < p.gapY - p.gapH / 2
          const hitBot = birdY + hitR > p.gapY + p.gapH / 2
          if (hitTop || hitBot) {
            takeHit(hitTop ? 1 : -1)
          }
        }

        if (p.x < -PIPE_W - 24) pipes.splice(i, 1)
      }
    })

    const input = createGameInput(k)
    input.onPress(() => {
      if (session.phase === 'ready') {
        session.start()
        flap()
        return
      }
      if (session.phase === 'playing') flap()
    })

    session.onCleanup(() => {
      input.cancel()
      k.destroyAll(TAG)
    })

    emitHud()
  },
}

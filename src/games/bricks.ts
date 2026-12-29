import type { MiniGameDef, Rgb } from '../types'
import { sfx } from '../runtime/audio'
import { getCatalogEntry } from './catalog'
import { addStarfield, popupText, screenFlash, spawnParticles, spawnRing } from './fx'
import { createGameInput } from './input'

interface Brick {
  x: number
  y: number
  w: number
  h: number
  hp: number
  maxHp: number
  color: Rgb
}

interface Powerup {
  x: number
  y: number
  vy: number
  kind: 'wide' | 'bonus'
}

const ROW_COLORS: Rgb[] = [
  [244, 63, 94],
  [251, 146, 60],
  [250, 204, 21],
  [52, 211, 153],
  [56, 189, 248],
  [167, 139, 250],
]

export const game: MiniGameDef = {
  id: 'bricks',
  sprites: [],
  async preload() {},
  mount(k, session) {
    const entry = getCatalogEntry(game.id)
    const pal = entry.palette
    const W = session.width
    const H = session.height
    const PADDLE_Y = H - 84
    const PADDLE_H = 18
    const BALL_R = 9
    k.setBackground(...pal.bg)

    addStarfield(k, session, [186, 230, 253], 22, 6)

    let lives = entry.initialLives
    let score = 0
    let level = 1
    let combo = 0
    let maxCombo = 0
    let paddleW = 104
    let wideTimer = 0
    let paddleX = W / 2
    let ballX = W / 2
    let ballY = PADDLE_Y - 26
    let ballVx = 0
    let ballVy = 0
    let launched = false
    const trail: { x: number; y: number }[] = []
    let bricks: Brick[] = []
    let powerups: Powerup[] = []

    function buildWave(lv: number) {
      bricks = []
      const cols = 7
      const rows = Math.min(6, 4 + Math.floor((lv - 1) / 2))
      const gap = 8
      const sidePad = 24
      const bw = Math.floor((W - sidePad * 2 - gap * (cols - 1)) / cols)
      const bh = 26
      const topY = session.playTop + 44

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const armor = lv >= 2 && r === 0 ? 2 : lv >= 4 && r <= 1 ? 2 : 1
          bricks.push({
            x: sidePad + c * (bw + gap) + bw / 2,
            y: topY + r * (bh + gap) + bh / 2,
            w: bw,
            h: bh,
            hp: armor,
            maxHp: armor,
            color: ROW_COLORS[(r + lv - 1) % ROW_COLORS.length],
          })
        }
      }
    }

    function resetBall() {
      launched = false
      ballX = paddleX
      ballY = PADDLE_Y - PADDLE_H / 2 - BALL_R - 4
      ballVx = 0
      ballVy = 0
      trail.length = 0
    }

    function launchBall() {
      if (launched) return
      launched = true
      const spd = Math.min(540, 385 + (level - 1) * 28)
      const ang = (k.rand(-28, 28) - 90) * (Math.PI / 180)
      ballVx = Math.cos(ang) * spd
      ballVy = Math.sin(ang) * spd
      sfx.jump()
    }

    function emitHud() {
      session.hud({
        lives,
        maxLives: entry.initialLives,
        score,
        combo,
        level,
      })
    }

    buildWave(level)
    resetBall()

    session.onDraw(() => {
      // Subtle top ceiling rail
      k.drawLine({
        p1: k.vec2(14, session.playTop + 8),
        p2: k.vec2(W - 14, session.playTop + 8),
        width: 3,
        color: k.rgb(...pal.accentRgb),
        opacity: 0.45,
      })

      // Bricks with glossy bevel highlights
      for (const b of bricks) {
        const damaged = b.hp < b.maxHp
        k.drawRect({
          pos: k.vec2(b.x, b.y),
          width: b.w,
          height: b.h,
          radius: 6,
          anchor: 'center',
          color: k.rgb(...b.color),
          opacity: damaged ? 0.65 : 1,
          outline: {
            width: b.hp >= 2 ? 3 : 2,
            color: b.hp >= 2 ? k.rgb(255, 255, 255) : k.rgb(12, 16, 28),
          },
        })
        k.drawRect({
          pos: k.vec2(b.x, b.y - b.h / 2 + 5),
          width: b.w - 10,
          height: 5,
          radius: 2,
          anchor: 'center',
          color: k.rgb(255, 255, 255),
          opacity: 0.35,
        })
      }

      // Falling powerups
      for (const p of powerups) {
        k.drawRect({
          pos: k.vec2(p.x, p.y),
          width: 30,
          height: 16,
          radius: 8,
          anchor: 'center',
          color: p.kind === 'wide' ? k.rgb(52, 211, 153) : k.rgb(250, 204, 21),
          outline: { width: 2, color: k.rgb(255, 255, 255) },
        })
      }

      // Ball trail
      for (let i = 0; i < trail.length; i++) {
        const tp = trail[i]
        const ratio = (i + 1) / trail.length
        k.drawCircle({
          pos: k.vec2(tp.x, tp.y),
          radius: BALL_R * ratio * 0.85,
          color: k.rgb(...pal.accentRgb),
          opacity: ratio * 0.36,
        })
      }

      // Paddle
      k.drawRect({
        pos: k.vec2(paddleX, PADDLE_Y),
        width: paddleW,
        height: PADDLE_H,
        radius: 9,
        anchor: 'center',
        color: wideTimer > 0 ? k.rgb(52, 211, 153) : k.rgb(...pal.accentRgb),
        outline: { width: 2.5, color: k.rgb(255, 255, 255) },
      })
      k.drawRect({
        pos: k.vec2(paddleX, PADDLE_Y - 4),
        width: paddleW - 18,
        height: 4,
        radius: 2,
        anchor: 'center',
        color: k.rgb(255, 255, 255),
        opacity: 0.45,
      })

      // Glowing plasma ball
      k.drawCircle({
        pos: k.vec2(ballX, ballY),
        radius: BALL_R,
        color: k.rgb(255, 250, 210),
        outline: { width: 2.5, color: k.rgb(...pal.accentRgb) },
      })
    })

    const input = createGameInput(k)

    session.onTick((dt) => {
      const targetW = wideTimer > 0 ? 154 : 104
      paddleW += (targetW - paddleW) * Math.min(1, dt * 10)
      const half = paddleW / 2 + 8

      if (input.device === 'keyboard') {
        if (input.isKeyDown('arrowleft') || input.isKeyDown('a')) paddleX -= 560 * dt
        if (input.isKeyDown('arrowright') || input.isKeyDown('d')) paddleX += 560 * dt
      } else if (input.hasPointer) {
        paddleX += (input.pos().x - paddleX) * Math.min(1, dt * 24)
      }
      paddleX = Math.max(half, Math.min(W - half, paddleX))

      if (!launched) {
        ballX = paddleX
        ballY = PADDLE_Y - PADDLE_H / 2 - BALL_R - 4
      }
    })

    session.onUpdate((dt) => {
      if (wideTimer > 0) wideTimer -= dt
      if (!launched) launchBall()

      trail.push({ x: ballX, y: ballY })
      if (trail.length > 9) trail.shift()

      ballX += ballVx * dt
      ballY += ballVy * dt

      // Walls
      if (ballX - BALL_R < 10) {
        ballX = 10 + BALL_R
        ballVx = Math.abs(ballVx)
        sfx.tap()
      } else if (ballX + BALL_R > W - 10) {
        ballX = W - 10 - BALL_R
        ballVx = -Math.abs(ballVx)
        sfx.tap()
      }
      if (ballY - BALL_R < session.playTop + 8) {
        ballY = session.playTop + 8 + BALL_R
        ballVy = Math.abs(ballVy)
        sfx.tap()
      }

      // Paddle bounce with angle control!
      if (
        ballVy > 0 &&
        ballY + BALL_R >= PADDLE_Y - PADDLE_H / 2 &&
        ballY - BALL_R <= PADDLE_Y + PADDLE_H / 2 &&
        Math.abs(ballX - paddleX) <= paddleW / 2 + BALL_R
      ) {
        const hitFrac = Math.max(-1, Math.min(1, (ballX - paddleX) / (paddleW / 2)))
        const spd = Math.min(600, Math.hypot(ballVx, ballVy) * 1.015)
        const angle = (-90 + hitFrac * 58) * (Math.PI / 180)
        ballVx = Math.cos(angle) * spd
        ballVy = Math.sin(angle) * spd
        ballY = PADDLE_Y - PADDLE_H / 2 - BALL_R - 1
        combo = 0
        sfx.tap()
        spawnParticles(k, session, ballX, PADDLE_Y - PADDLE_H / 2, pal.accentRgb, 5, 130, 180, 4)
        emitHud()
      }

      // Brick collisions
      for (let i = bricks.length - 1; i >= 0; i--) {
        const b = bricks[i]
        const dx = ballX - b.x
        const dy = ballY - b.y
        if (Math.abs(dx) <= b.w / 2 + BALL_R && Math.abs(dy) <= b.h / 2 + BALL_R) {
          const overlapX = b.w / 2 + BALL_R - Math.abs(dx)
          const overlapY = b.h / 2 + BALL_R - Math.abs(dy)
          if (overlapX < overlapY) {
            ballVx *= -1
            ballX += dx > 0 ? overlapX : -overlapX
          } else {
            ballVy *= -1
            ballY += dy > 0 ? overlapY : -overlapY
          }

          b.hp--
          combo++
          maxCombo = Math.max(maxCombo, combo)
          if (b.hp <= 0) {
            score += combo >= 5 ? 2 : 1
            sfx.score(combo)
            spawnParticles(k, session, b.x, b.y, b.color, 10, 210, 320, 6)
            spawnRing(k, session, b.x, b.y, b.color, 10, 36, 0.22, 2.5)
            if (k.rand(0, 1) < 0.14) {
              powerups.push({ x: b.x, y: b.y, vy: 165, kind: k.rand(0, 1) < 0.55 ? 'wide' : 'bonus' })
            }
            bricks.splice(i, 1)
            session.shake(3)
          } else {
            sfx.tap()
            spawnParticles(k, session, b.x, b.y, [255, 255, 255], 5, 140, 240, 4)
          }
          emitHud()
          break
        }
      }

      // Powerups
      for (let i = powerups.length - 1; i >= 0; i--) {
        const p = powerups[i]
        p.y += p.vy * dt
        if (Math.abs(p.y - PADDLE_Y) < 22 && Math.abs(p.x - paddleX) < paddleW / 2 + 16) {
          if (p.kind === 'wide') {
            wideTimer = 8
            popupText(k, session, paddleX, PADDLE_Y - 26, 'WIDE!', [52, 211, 153], 17)
          } else {
            score += 5
            popupText(k, session, paddleX, PADDLE_Y - 26, '+5', [250, 204, 21], 19)
          }
          sfx.bonus()
          powerups.splice(i, 1)
          emitHud()
          continue
        }
        if (p.y > H + 30) powerups.splice(i, 1)
      }

      // Next wave!
      if (bricks.length === 0) {
        level++
        score += 5
        sfx.levelUp()
        popupText(k, session, W / 2, H * 0.45, `WAVE ${level}!`, [250, 204, 21], 22, 40)
        buildWave(level)
        resetBall()
        emitHud()
        return
      }

      // Dropped ball
      if (ballY > H + 36) {
        lives--
        combo = 0
        sfx.hit()
        screenFlash(k, session, pal.danger, 0.28, 10, 0.28)
        emitHud()
        if (lives <= 0) {
          session.lose(score, { maxCombo, bonusStat: `Wave ${level}` })
          return
        }
        resetBall()
      }
    })

    input.onPress(() => {
      if (session.phase === 'ready') session.start()
      else if (!launched) launchBall()
    })

    session.onCleanup(() => input.cancel())
    emitHud()
  },
}

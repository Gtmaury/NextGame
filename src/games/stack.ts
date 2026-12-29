import type { MiniGameDef, Rgb } from '../types'
import { sfx } from '../runtime/audio'
import { getCatalogEntry } from './catalog'
import { addStarfield, popupText, screenFlash, spawnParticles } from './fx'
import { createGameInput } from './input'

interface Block {
  x: number
  y: number
  w: number
  color: Rgb
}

interface Scrap {
  x: number
  y: number
  w: number
  vx: number
  vy: number
  rot: number
  vr: number
  color: Rgb
  life: number
}

function tierColor(i: number): Rgb {
  const palette: Rgb[] = [
    [167, 139, 250],
    [129, 140, 248],
    [56, 189, 248],
    [45, 212, 191],
    [52, 211, 153],
    [250, 204, 21],
    [251, 146, 60],
    [244, 114, 182],
  ]
  return palette[i % palette.length]
}

export const game: MiniGameDef = {
  id: 'stack',
  sprites: [],
  async preload() {},
  mount(k, session) {
    const entry = getCatalogEntry(game.id)
    const pal = entry.palette
    const W = session.width
    const H = session.height
    const BLOCK_H = 30
    const BASE_W = 240
    const BASE_Y = H - 108
    k.setBackground(...pal.bg)

    addStarfield(k, session, [215, 205, 255], 24, 6)

    let lives = entry.initialLives
    let score = 0
    let combo = 0
    let maxCombo = 0
    let camY = 0
    let targetCamY = 0
    let moverX = W / 2
    let moverW = BASE_W
    let moverDir = 1
    let flashPerfect = 0

    const stack: Block[] = [{ x: W / 2, y: BASE_Y, w: BASE_W, color: tierColor(0) }]
    const scraps: Scrap[] = []

    function emitHud() {
      session.hud({
        lives,
        maxLives: entry.initialLives,
        score,
        combo,
        level: 1 + Math.floor(score / 5),
      })
    }

    session.onDraw(() => {
      // Smooth height markers in background
      for (let h = 5; h <= score + 10; h += 5) {
        const wy = BASE_Y - h * BLOCK_H + camY
        if (wy < session.playTop || wy > H) continue
        k.drawLine({
          p1: k.vec2(24, wy),
          p2: k.vec2(W - 24, wy),
          width: 1,
          color: k.rgb(180, 170, 220),
          opacity: 0.14,
        })
        k.drawText({
          text: `${h}m`,
          size: 10,
          font: 'pixel',
          pos: k.vec2(38, wy - 10),
          color: k.rgb(180, 170, 220),
          opacity: 0.35,
        })
      }

      // Draw stacked tower blocks with bevel highlight
      for (const b of stack) {
        const sy = b.y + camY
        if (sy > H + 40 || sy < -40) continue
        k.drawRect({
          pos: k.vec2(b.x, sy),
          width: b.w,
          height: BLOCK_H,
          radius: 4,
          anchor: 'center',
          color: k.rgb(...b.color),
          outline: { width: 2, color: k.rgb(18, 12, 32) },
        })
        k.drawRect({
          pos: k.vec2(b.x, sy - BLOCK_H / 2 + 5),
          width: Math.max(4, b.w - 8),
          height: 5,
          radius: 2,
          anchor: 'center',
          color: k.rgb(255, 255, 255),
          opacity: 0.32,
        })
      }

      // Falling cut-off overhangs!
      for (const s of scraps) {
        k.drawRect({
          pos: k.vec2(s.x, s.y + camY),
          width: s.w,
          height: BLOCK_H,
          radius: 4,
          anchor: 'center',
          angle: s.rot,
          color: k.rgb(...s.color),
          opacity: Math.max(0, s.life / 0.8),
        })
      }

      // Active moving slab
      const top = stack[stack.length - 1]
      const my = top.y - BLOCK_H + camY
      const mc = tierColor(stack.length)
      k.drawRect({
        pos: k.vec2(moverX, my),
        width: moverW,
        height: BLOCK_H,
        radius: 4,
        anchor: 'center',
        color: k.rgb(...mc),
        outline: { width: 3, color: k.rgb(255, 255, 255) },
      })

      if (flashPerfect > 0) {
        k.drawRect({
          pos: k.vec2(top.x, top.y + camY),
          width: top.w + 16,
          height: BLOCK_H + 10,
          radius: 6,
          anchor: 'center',
          fill: false,
          outline: { width: 4, color: k.rgb(250, 204, 21), opacity: flashPerfect },
        })
      }
    })

    function drop() {
      if (session.phase !== 'playing') return
      const prev = stack[stack.length - 1]
      const diff = moverX - prev.x
      const absDiff = Math.abs(diff)
      const col = tierColor(stack.length)

      // Generous PERFECT snap!
      if (absDiff <= 6) {
        combo++
        maxCombo = Math.max(maxCombo, combo)
        // Reward sustained perfection by widening the slab slightly!
        const grow = combo >= 3 ? Math.min(BASE_W - prev.w, 10) : 0
        const nw = prev.w + grow
        stack.push({ x: prev.x, y: prev.y - BLOCK_H, w: nw, color: col })
        moverW = nw
        score++
        flashPerfect = 1
        sfx.perfect(combo)
        spawnParticles(k, session, prev.x, prev.y - BLOCK_H + camY, [250, 204, 21], 14, 200, 220, 6)
        popupText(
          k,
          session,
          prev.x,
          prev.y - BLOCK_H - 18 + camY,
          combo >= 2 ? `PERFECT x${combo}!` : 'PERFECT!',
          [250, 204, 21],
          16,
        )
        session.hitStop(0.03)
      } else {
        const left = Math.max(moverX - moverW / 2, prev.x - prev.w / 2)
        const right = Math.min(moverX + moverW / 2, prev.x + prev.w / 2)
        const overlap = right - left

        if (overlap < 10) {
          lives--
          combo = 0
          sfx.hit()
          screenFlash(k, session, pal.danger, 0.28, 10, 0.26)
          scraps.push({
            x: moverX,
            y: prev.y - BLOCK_H,
            w: moverW,
            vx: moverDir * 60,
            vy: -40,
            rot: 0,
            vr: moverDir * 140,
            color: col,
            life: 0.8,
          })
          emitHud()
          if (lives <= 0) {
            session.lose(score, { maxCombo })
            return
          }
          moverX = moverDir > 0 ? moverW / 2 + 20 : W - moverW / 2 - 20
          return
        }

        // Spawn falling overhang scrap!
        const scrapW = moverW - overlap
        const scrapSide = diff > 0 ? 1 : -1
        const scrapX = scrapSide > 0 ? right + scrapW / 2 : left - scrapW / 2
        scraps.push({
          x: scrapX,
          y: prev.y - BLOCK_H,
          w: scrapW,
          vx: scrapSide * 65,
          vy: -30,
          rot: 0,
          vr: scrapSide * 130,
          color: col,
          life: 0.8,
        })

        combo = 0
        const nx = (left + right) / 2
        stack.push({ x: nx, y: prev.y - BLOCK_H, w: overlap, color: col })
        moverW = overlap
        score++
        sfx.score(1)
        popupText(k, session, nx, prev.y - BLOCK_H - 16 + camY, '+1', [237, 233, 254], 16)
      }

      // Smooth upward camera scroll & prune deep history to prevent unbounded array growth
      const idealTop = H * 0.56
      const newTopY = stack[stack.length - 1].y
      if (newTopY + targetCamY < idealTop) {
        targetCamY = idealTop - newTopY
      }
      if (stack.length > 36) stack.shift()

      moverDir = score % 2 === 0 ? 1 : -1
      moverX = moverDir > 0 ? moverW / 2 + 16 : W - moverW / 2 - 16
      emitHud()
    }

    session.onTick((dt) => {
      camY += (targetCamY - camY) * Math.min(1, dt * 8)
      flashPerfect = Math.max(0, flashPerfect - dt * 3.5)
      for (let i = scraps.length - 1; i >= 0; i--) {
        const s = scraps[i]
        s.life -= dt
        s.vy += 680 * dt
        s.x += s.vx * dt
        s.y += s.vy * dt
        s.rot += s.vr * dt
        if (s.life <= 0) scraps.splice(i, 1)
      }
      if (session.phase === 'ready') {
        moverX = W / 2 + Math.sin(performance.now() * 0.0025) * 90
      }
    })

    session.onUpdate((dt) => {
      const spd = Math.min(480, 210 + score * 12)
      moverX += moverDir * spd * dt
      const edge = moverW / 2 + 12
      if (moverX > W - edge) {
        moverX = W - edge
        moverDir = -1
      } else if (moverX < edge) {
        moverX = edge
        moverDir = 1
      }
    })

    const input = createGameInput(k)
    input.onPress(() => {
      if (session.phase === 'ready') {
        session.start()
        return
      }
      drop()
    })

    session.onCleanup(() => input.cancel())
    emitHud()
  },
}

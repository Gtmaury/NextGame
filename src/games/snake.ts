import type { MiniGameDef } from '../types'
import { sfx } from '../runtime/audio'
import { getCatalogEntry } from './catalog'
import { addBackdropGlow, popupText, screenFlash, spawnParticles, spawnRing } from './fx'
import { createGameInput } from './input'

type Vec = { x: number; y: number }

export const game: MiniGameDef = {
  id: 'snake',
  sprites: [],
  async preload() {},
  mount(k, session) {
    const entry = getCatalogEntry(game.id)
    const pal = entry.palette
    const W = session.width
    const H = session.height
    k.setBackground(...pal.bg)

    // Clean arcade grid strictly below DOM HUD
    const COLS = 16
    const ROWS = 22
    const CELL = 26
    const BOARD_W = COLS * CELL
    const BOARD_H = ROWS * CELL
    const OX = Math.floor((W - BOARD_W) / 2)
    const OY = Math.floor(session.playTop + 26)

    addBackdropGlow(k, session, pal.accentRgb, W / 2, OY + BOARD_H / 2, 230, 0.08)

    let score = 0
    let combo = 0
    let maxCombo = 0
    let comboTimer = 0
    let moveAcc = 0
    let animT = 0

    let snake: Vec[] = [
      { x: 8, y: 11 },
      { x: 7, y: 11 },
      { x: 6, y: 11 },
    ]
    let dir: Vec = { x: 1, y: 0 }
    let nextQueue: Vec[] = []
    let apple: Vec = { x: 12, y: 11 }
    let golden: (Vec & { ttl: number }) | null = null

    function cellCenter(c: Vec) {
      return {
        x: OX + c.x * CELL + CELL / 2,
        y: OY + c.y * CELL + CELL / 2,
      }
    }

    function randomFreeCell(): Vec {
      for (let tries = 0; tries < 200; tries++) {
        const cx = Math.floor(k.rand(0, COLS))
        const cy = Math.floor(k.rand(0, ROWS))
        if (snake.some((s) => s.x === cx && s.y === cy)) continue
        if (apple.x === cx && apple.y === cy) continue
        if (golden && golden.x === cx && golden.y === cy) continue
        return { x: cx, y: cy }
      }
      return { x: 0, y: 0 }
    }

    function queueDir(dx: number, dy: number) {
      const ref = nextQueue.length ? nextQueue[nextQueue.length - 1] : dir
      // Prevent instant 180-degree self-reversal
      if (ref.x === -dx && ref.y === -dy) return
      if (ref.x === dx && ref.y === dy) return
      if (nextQueue.length < 2) nextQueue.push({ x: dx, y: dy })
    }

    function emitHud() {
      session.hud({
        score,
        combo,
        level: 1 + Math.floor(score / 6),
      })
    }

    session.onDraw(() => {
      // Board backdrop + subtle checkerboard grid
      k.drawRect({
        pos: k.vec2(OX - 6, OY - 6),
        width: BOARD_W + 12,
        height: BOARD_H + 12,
        radius: 12,
        color: k.rgb(12, 22, 18),
        outline: { width: 3, color: k.rgb(...pal.accentRgb), opacity: 0.55 },
      })

      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          if ((x + y) % 2 === 0) {
            k.drawRect({
              pos: k.vec2(OX + x * CELL, OY + y * CELL),
              width: CELL,
              height: CELL,
              color: k.rgb(22, 40, 32),
              opacity: 0.55,
            })
          }
        }
      }

      // Red glossy apple
      const ac = cellCenter(apple)
      const pulse = 1 + Math.sin(animT * 6) * 0.08
      k.drawCircle({
        pos: k.vec2(ac.x, ac.y),
        radius: (CELL * 0.4) * pulse,
        color: k.rgb(244, 63, 94),
        outline: { width: 2, color: k.rgb(34, 10, 14) },
      })
      k.drawCircle({
        pos: k.vec2(ac.x - 3, ac.y - 3),
        radius: 3,
        color: k.rgb(255, 220, 226),
      })
      k.drawRect({
        pos: k.vec2(ac.x + 2, ac.y - 10),
        width: 5,
        height: 4,
        radius: 2,
        anchor: 'center',
        color: k.rgb(74, 222, 128),
      })

      // Golden bonus apple with pulsing hollow ring
      if (golden) {
        const gc = cellCenter(golden)
        const gr = CELL * 0.46
        k.drawCircle({
          pos: k.vec2(gc.x, gc.y),
          radius: gr + 4 + Math.sin(animT * 10) * 3,
          fill: false,
          outline: { width: 2, color: k.rgb(250, 204, 21), opacity: golden.ttl < 2 ? (Math.sin(animT * 24) > 0 ? 1 : 0.25) : 0.8 },
        })
        k.drawCircle({
          pos: k.vec2(gc.x, gc.y),
          radius: CELL * 0.42,
          color: k.rgb(250, 204, 21),
          outline: { width: 2, color: k.rgb(120, 53, 15) },
        })
        k.drawCircle({
          pos: k.vec2(gc.x - 3, gc.y - 3),
          radius: 3.5,
          color: k.rgb(255, 255, 220),
        })
      }

      // Snake segments (tail -> head)
      for (let i = snake.length - 1; i >= 0; i--) {
        const s = snake[i]
        const sc = cellCenter(s)
        const isHead = i === 0
        const t = i / Math.max(1, snake.length - 1)
        const segSize = isHead ? CELL - 2 : CELL - 4 - t * 3
        k.drawRect({
          pos: k.vec2(sc.x, sc.y),
          width: segSize,
          height: segSize,
          radius: isHead ? 8 : 6,
          anchor: 'center',
          color: isHead
            ? k.rgb(134, 239, 172)
            : k.rgb(
                Math.round(52 - t * 22),
                Math.round(211 - t * 70),
                Math.round(135 - t * 40),
              ),
          outline: { width: 2, color: k.rgb(12, 32, 22) },
        })

        // Cute eyes pointing in travel direction!
        if (isHead) {
          const ex = dir.x * 5
          const ey = dir.y * 5
          const px = -dir.y * 5
          const py = dir.x * 5
          for (const side of [-1, 1]) {
            k.drawCircle({
              pos: k.vec2(sc.x + ex + px * side, sc.y + ey + py * side),
              radius: 3,
              color: k.rgb(255, 255, 255),
            })
            k.drawCircle({
              pos: k.vec2(sc.x + ex + dir.x * 1.4 + px * side, sc.y + ey + dir.y * 1.4 + py * side),
              radius: 1.6,
              color: k.rgb(14, 22, 18),
            })
          }
        }
      }
    })

    function stepSnake() {
      if (nextQueue.length) {
        const nd = nextQueue.shift()!
        if (!(nd.x === -dir.x && nd.y === -dir.y)) dir = nd
      }

      const head = snake[0]
      const nh = { x: head.x + dir.x, y: head.y + dir.y }

      // Wall or self collision
      const hitWall = nh.x < 0 || nh.x >= COLS || nh.y < 0 || nh.y >= ROWS
      const hitSelf = snake.some((s, idx) => idx < snake.length - 1 && s.x === nh.x && s.y === nh.y)
      if (hitWall || hitSelf) {
        const hc = cellCenter(head)
        sfx.hit()
        screenFlash(k, session, pal.danger, 0.34, 12, 0.3)
        spawnParticles(k, session, hc.x, hc.y, pal.accentRgb, 18, 220, 260, 6)
        session.hitStop(0.05)
        session.lose(score, { maxCombo, bonusStat: `${snake.length} len` })
        return
      }

      snake.unshift(nh)
      let grew = false

      if (nh.x === apple.x && nh.y === apple.y) {
        grew = true
        combo = comboTimer > 0 ? combo + 1 : 1
        maxCombo = Math.max(maxCombo, combo)
        comboTimer = 4.5
        const pts = combo >= 4 ? 2 : 1
        score += pts
        const ac = cellCenter(apple)
        sfx.score(combo)
        spawnParticles(k, session, ac.x, ac.y, [244, 63, 94], 10, 170, 240, 5)
        spawnRing(k, session, ac.x, ac.y, pal.accentRgb, 10, 38, 0.24, 2.5)
        popupText(k, session, ac.x, ac.y - 16, pts > 1 ? `+${pts}` : '+1', [255, 255, 255], 17)
        apple = randomFreeCell()
        if (!golden && score >= 4 && k.rand(0, 1) < 0.28) {
          const g = randomFreeCell()
          golden = { ...g, ttl: 6.5 }
        }
        emitHud()
      } else if (golden && nh.x === golden.x && nh.y === golden.y) {
        grew = true
        const gc = cellCenter(golden)
        score += 4
        combo++
        maxCombo = Math.max(maxCombo, combo)
        comboTimer = 5
        sfx.bonus()
        spawnParticles(k, session, gc.x, gc.y, [250, 204, 21], 16, 220, 220, 6)
        spawnRing(k, session, gc.x, gc.y, [250, 204, 21], 12, 48, 0.28, 3)
        popupText(k, session, gc.x, gc.y - 18, '+4', [250, 204, 21], 20)
        golden = null
        emitHud()
      }

      if (!grew) snake.pop()
    }

    session.onTick((dt) => {
      animT += dt
    })

    session.onUpdate((dt) => {
      if (comboTimer > 0) comboTimer -= dt
      else if (combo > 0) {
        combo = 0
        emitHud()
      }

      if (golden) {
        golden.ttl -= dt
        if (golden.ttl <= 0) golden = null
      }

      const stepInterval = Math.max(0.078, 0.165 - Math.floor(score / 4) * 0.01)
      moveAcc += dt
      if (moveAcc >= stepInterval) {
        moveAcc -= stepInterval
        stepSnake()
      }
    })

    // Swipe + Arrow/WASD + Tap relative to head!
    let swipeStart: Vec | null = null
    let swiped = false
    const input = createGameInput(k)
    input.onPress((p) => {
      if (session.phase === 'ready') {
        session.start()
        return
      }
      swipeStart = p
      swiped = false
    })
    input.onMove((p) => {
      if (!swipeStart || swiped || session.phase !== 'playing') return
      const dx = p.x - swipeStart.x
      const dy = p.y - swipeStart.y
      if (Math.hypot(dx, dy) >= 24) {
        swiped = true
        if (Math.abs(dx) > Math.abs(dy)) queueDir(dx > 0 ? 1 : -1, 0)
        else queueDir(0, dy > 0 ? 1 : -1)
      }
    })
    input.onRelease((p) => {
      if (!swipeStart || swiped || session.phase !== 'playing') {
        swipeStart = null
        return
      }
      // Tap steer relative to snake head for comfortable one-hand mobile play
      const hc = cellCenter(snake[0])
      const dx = p.x - hc.x
      const dy = p.y - hc.y
      if (Math.hypot(dx, dy) > 20) {
        if (Math.abs(dx) > Math.abs(dy)) queueDir(dx > 0 ? 1 : -1, 0)
        else queueDir(0, dy > 0 ? 1 : -1)
      }
      swipeStart = null
    })
    input.onKey((key) => {
      if (session.phase !== 'playing') return
      if (key === 'arrowleft' || key === 'a') queueDir(-1, 0)
      else if (key === 'arrowright' || key === 'd') queueDir(1, 0)
      else if (key === 'arrowup' || key === 'w') queueDir(0, -1)
      else if (key === 'arrowdown' || key === 's') queueDir(0, 1)
    })

    session.onCleanup(() => input.cancel())
    emitHud()
  },
}

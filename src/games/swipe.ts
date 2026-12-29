import type { MiniGameDef } from '../types'
import { sfx } from '../runtime/audio'
import { loadGameSprites } from './assets'
import { getCatalogEntry } from './catalog'
import { popupText, screenFlash, spawnParticles, spawnRing } from './fx'
import { createGameInput } from './input'

interface Obstacle {
  lane: number
  y: number
  speed: number
  waveId: number
  sprite: any
  hit: boolean
}

interface Coin {
  lane: number
  y: number
  speed: number
  sprite: any
}

export const game: MiniGameDef = {
  id: 'swipe',
  sprites: ['swipe-car', 'swipe-barrier', 'stars-star'],
  async preload(k) {
    await loadGameSprites(k, game.id)
  },
  mount(k, session) {
    const entry = getCatalogEntry(game.id)
    const pal = entry.palette
    const TAG = game.id
    const W = session.width
    const H = session.height
    k.setBackground(...pal.bg)

    const LANE_W = 122
    const laneXs = [W / 2 - LANE_W, W / 2, W / 2 + LANE_W]
    const roadLeft = W / 2 - LANE_W * 1.5 - 12
    const roadW = LANE_W * 3 + 24
    const playerY = H - 118

    let lives = entry.initialLives
    let score = 0
    let combo = 0
    let maxCombo = 0
    let lane = 1
    let playerX = laneXs[lane]
    let roadScroll = 0
    let spawnT = 0.75
    let invuln = 0
    let waveCounter = 0
    const scoredWaves = new Set<number>()
    const obstacles: Obstacle[] = []
    const coins: Coin[] = []

    const car = k.add([
      k.sprite('swipe-car'),
      k.pos(playerX, playerY),
      k.anchor('center'),
      k.scale(0.95),
      k.rotate(0),
      k.opacity(1),
      k.z(10),
      TAG,
    ])

    function emitHud() {
      session.hud({
        lives,
        maxLives: entry.initialLives,
        score,
        combo,
        level: 1 + Math.floor(score / 8),
      })
    }

    // Scrolling retro asphalt road + lane dashes + side curbs
    session.onDraw(() => {
      // Asphalt deck
      k.drawRect({
        pos: k.vec2(roadLeft, 0),
        width: roadW,
        height: H,
        color: k.rgb(28, 26, 32),
      })
      // Shoulder rumble strips
      const stripeH = 38
      for (let y = -stripeH + (roadScroll % (stripeH * 2)); y < H + stripeH; y += stripeH) {
        const alt = Math.floor((y - (roadScroll % (stripeH * 2))) / stripeH) % 2 === 0
        k.drawRect({
          pos: k.vec2(roadLeft - 10, y),
          width: 10,
          height: stripeH,
          color: alt ? k.rgb(239, 68, 68) : k.rgb(245, 240, 232),
        })
        k.drawRect({
          pos: k.vec2(roadLeft + roadW, y),
          width: 10,
          height: stripeH,
          color: alt ? k.rgb(239, 68, 68) : k.rgb(245, 240, 232),
        })
      }
      // Dashed lane dividers
      for (let d = 1; d <= 2; d++) {
        const dx = roadLeft + 12 + d * LANE_W
        for (let y = -48 + (roadScroll % 72); y < H + 48; y += 72) {
          k.drawRect({
            pos: k.vec2(dx, y),
            width: 5,
            height: 36,
            anchor: 'top',
            color: k.rgb(255, 230, 190),
            opacity: 0.42,
          })
        }
      }
    })

    function setLane(next: number) {
      const clamped = Math.max(0, Math.min(2, next))
      if (clamped !== lane) {
        lane = clamped
        sfx.tap()
      }
    }

    function spawnWave() {
      const speed = Math.min(540, 260 + score * 9)
      const waveId = ++waveCounter
      // Always guarantee at least 1 open lane!
      const openLane = Math.floor(k.rand(0, 3))
      const twoBlock = score >= 5 && k.rand(0, 1) < Math.min(0.65, 0.25 + score * 0.015)
      const blocked: number[] = []
      if (twoBlock) {
        for (let i = 0; i < 3; i++) if (i !== openLane) blocked.push(i)
      } else {
        const others = [0, 1, 2].filter((i) => i !== openLane)
        blocked.push(others[Math.floor(k.rand(0, others.length))])
      }

      for (const li of blocked) {
        const sp = k.add([
          k.sprite('swipe-barrier'),
          k.pos(laneXs[li], -52),
          k.anchor('center'),
          k.scale(0.88),
          k.z(6),
          TAG,
        ])
        obstacles.push({ lane: li, y: -52, speed, waveId, sprite: sp, hit: false })
      }

      // Bonus coin in the safe lane occasionally
      if (k.rand(0, 1) < 0.45) {
        const sp = k.add([
          k.sprite('stars-star'),
          k.pos(laneXs[openLane], -52),
          k.anchor('center'),
          k.scale(0.42),
          k.rotate(0),
          k.z(5),
          TAG,
        ])
        coins.push({ lane: openLane, y: -52, speed, sprite: sp })
      }
    }

    function takeHit(ox: number, oy: number) {
      if (invuln > 0) return
      lives--
      combo = 0
      invuln = 1.0
      sfx.hit()
      screenFlash(k, session, pal.danger, 0.3, 12, 0.28)
      spawnParticles(k, session, ox, oy, [255, 110, 90], 14, 240, 260, 7)
      session.hitStop(0.05)
      emitHud()
      if (lives <= 0) {
        session.lose(score, { maxCombo })
      }
    }

    session.onTick((dt) => {
      const roadSpd = session.phase === 'playing' ? Math.min(540, 260 + score * 9) : 140
      roadScroll += roadSpd * dt
      // Smooth spring interpolation — NO fighting tweens!
      const targetX = laneXs[lane]
      const diff = targetX - playerX
      playerX += diff * Math.min(1, dt * 18)
      car.pos.x = playerX
      car.angle = Math.max(-16, Math.min(16, diff * 0.22))
    })

    session.onUpdate((dt) => {
      if (invuln > 0) {
        invuln -= dt
        car.opacity = Math.sin(invuln * 28) > 0 ? 1 : 0.32
      } else {
        car.opacity = 1
      }

      spawnT -= dt
      if (spawnT <= 0) {
        spawnWave()
        const spd = Math.min(540, 260 + score * 9)
        spawnT = Math.max(0.55, (235 / spd) * k.rand(0.92, 1.15))
      }

      // Move obstacles & check TRUE visual X collision!
      for (let i = obstacles.length - 1; i >= 0; i--) {
        const o = obstacles[i]
        o.y += o.speed * dt
        o.sprite.pos.y = o.y

        if (!scoredWaves.has(o.waveId) && o.y > playerY + 42) {
          scoredWaves.add(o.waveId)
          score++
          emitHud()
        }

        const dx = Math.abs(playerX - o.sprite.pos.x)
        const dy = Math.abs(playerY - o.y)
        if (!o.hit && dx < 40 && dy < 48) {
          o.hit = true
          o.sprite.destroy()
          obstacles.splice(i, 1)
          takeHit(playerX, o.y)
          continue
        }
        if (o.y > H + 64) {
          o.sprite.destroy()
          obstacles.splice(i, 1)
        }
      }

      // Coins
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i]
        c.y += c.speed * dt
        c.sprite.pos.y = c.y
        c.sprite.angle += 180 * dt
        if (Math.abs(playerX - c.sprite.pos.x) < 42 && Math.abs(playerY - c.y) < 48) {
          score += 2
          combo++
          maxCombo = Math.max(maxCombo, combo)
          sfx.bonus()
          spawnRing(k, session, c.sprite.pos.x, c.y, [250, 204, 21], 12, 46, 0.25, 3)
          popupText(k, session, c.sprite.pos.x, c.y - 18, '+2', [250, 204, 21], 17)
          c.sprite.destroy()
          coins.splice(i, 1)
          emitHud()
          continue
        }
        if (c.y > H + 56) {
          c.sprite.destroy()
          coins.splice(i, 1)
        }
      }
    })

    let dragStart: { x: number; y: number } | null = null
    let swiped = false
    const input = createGameInput(k)
    input.onPress((p) => {
      if (session.phase === 'ready') {
        session.start()
        return
      }
      if (session.phase !== 'playing') return
      dragStart = p
      swiped = false
    })
    input.onMove((p) => {
      if (!dragStart || swiped || session.phase !== 'playing') return
      const dx = p.x - dragStart.x
      if (Math.abs(dx) >= 34) {
        swiped = true
        setLane(lane + (dx > 0 ? 1 : -1))
      }
    })
    input.onRelease((p) => {
      if (session.phase !== 'playing' || !dragStart) {
        dragStart = null
        return
      }
      // Tap left/right half OR tap directly on a lane!
      if (!swiped && Math.abs(p.x - dragStart.x) < 16) {
        if (p.x < W * 0.42) setLane(lane - 1)
        else if (p.x > W * 0.58) setLane(lane + 1)
        else if (lane !== 1) setLane(1)
      }
      dragStart = null
    })
    input.onKey((key) => {
      if (session.phase !== 'playing') return
      if (key === 'arrowleft' || key === 'a') setLane(lane - 1)
      if (key === 'arrowright' || key === 'd') setLane(lane + 1)
    })

    session.onCleanup(() => {
      input.cancel()
      k.destroyAll(TAG)
    })

    emitHud()
  },
}

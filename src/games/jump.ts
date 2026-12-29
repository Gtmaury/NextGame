import type { MiniGameDef } from '../types'
import { sfx } from '../runtime/audio'
import { loadGameSprites } from './assets'
import { getCatalogEntry } from './catalog'
import { popupText, screenFlash, spawnParticles, spawnRing } from './fx'
import { createGameInput } from './input'

interface Gap {
  x: number
  w: number
  counted: boolean
  fell: boolean
}

interface Coin {
  x: number
  y: number
  taken: boolean
}

export const game: MiniGameDef = {
  id: 'jump',
  sprites: ['jump-player', 'jump-ground', 'stars-star'],
  async preload(k) {
    await loadGameSprites(k, game.id)
  },
  mount(k, session) {
    const entry = getCatalogEntry(game.id)
    const pal = entry.palette
    const TAG = game.id
    const W = session.width
    const H = session.height
    const GROUND_Y = H - 110
    const PLAYER_X = W * 0.27
    const PLAYER_HALF = 22
    const FUEL_MAX = 1.2
    const CEILING_Y = session.playTop + 34 // Safely BELOW DOM HUD!
    k.setBackground(...pal.bg)

    let lives = entry.initialLives
    let score = 0
    let vy = 0
    let onGround = true
    let coyoteT = 0
    let bufferT = 0
    let holding = false
    let fuel = FUEL_MAX
    let scroll = 0
    let nextGapAt = W * 0.92
    let landSquash = 0
    let animT = 0

    const gaps: Gap[] = []
    const coins: Coin[] = []

    const player = k.add([
      k.sprite('jump-player'),
      k.pos(PLAYER_X, GROUND_Y - PLAYER_HALF),
      k.anchor('center'),
      k.scale(0.62),
      k.opacity(1),
      k.z(12),
      TAG,
    ])

    const clouds = Array.from({ length: 5 }, (_, i) => ({
      x: i * 120 + k.rand(0, 40),
      y: k.rand(session.playTop + 35, 290),
      w: k.rand(56, 100),
      spd: k.rand(14, 28),
    }))

    function addGap() {
      const w = k.rand(86, Math.min(200, 118 + score * 4))
      gaps.push({ x: nextGapAt, w, counted: false, fell: false })
      // Place an inviting coin arc above the gap!
      if (k.rand(0, 1) < 0.8) {
        coins.push({
          x: nextGapAt + w / 2,
          y: GROUND_Y - k.rand(95, 165),
          taken: false,
        })
      }
      const minDist = Math.max(195, 260 - score * 4)
      const maxDist = Math.max(280, 360 - score * 5)
      nextGapAt += k.rand(minDist, maxDist)
    }
    addGap()
    addGap()

    function emitHud() {
      session.hud({
        lives,
        maxLives: entry.initialLives,
        score,
        level: 1 + Math.floor(score / 6),
      })
    }

    // Parallax sunset + clouds + crisp terrain platforms with edge caps + fuel meter underneath player
    session.onDraw(() => {
      // Sky sunset bands
      k.drawRect({ pos: k.vec2(0, 0), width: W, height: 220, color: k.rgb(44, 22, 34), opacity: 0.45 })
      k.drawCircle({ pos: k.vec2(W - 86, 185), radius: 52, color: k.rgb(251, 146, 60), opacity: 0.25 })
      k.drawCircle({ pos: k.vec2(W - 86, 185), radius: 34, color: k.rgb(253, 224, 71), opacity: 0.42 })

      // Drifting parallax clouds
      for (const c of clouds) {
        k.drawRect({
          pos: k.vec2(c.x, c.y),
          width: c.w,
          height: 18,
          radius: 9,
          color: k.rgb(255, 232, 210),
          opacity: 0.14,
        })
      }

      // Draw solid terrain segments between gaps
      let segStart = -20
      const visibleGaps = gaps
        .map((g) => ({ sx: g.x - scroll, ex: g.x + g.w - scroll }))
        .filter((g) => g.ex > -20 && g.sx < W + 20)
        .sort((a, b) => a.sx - b.sx)

      const drawSeg = (x0: number, x1: number) => {
        if (x1 <= x0) return
        const w = x1 - x0
        // Dirt body
        k.drawRect({
          pos: k.vec2(x0, GROUND_Y + 12),
          width: w,
          height: H - GROUND_Y,
          color: k.rgb(88, 56, 38),
        })
        // Deep shadow stripe
        k.drawRect({
          pos: k.vec2(x0, GROUND_Y + 34),
          width: w,
          height: H - GROUND_Y,
          color: k.rgb(58, 36, 26),
        })
        // Top grass/amber lip
        k.drawRect({
          pos: k.vec2(x0, GROUND_Y),
          width: w,
          height: 16,
          radius: 4,
          color: k.rgb(245, 158, 11),
          outline: { width: 2, color: k.rgb(42, 24, 14) },
        })
      }

      for (const g of visibleGaps) {
        drawSeg(segStart, g.sx)
        segStart = g.ex
      }
      drawSeg(segStart, W + 40)

      // Coins above gaps
      for (const c of coins) {
        if (c.taken) continue
        const cx = c.x - scroll
        if (cx < -30 || cx > W + 30) continue
        const bob = Math.sin(animT * 5 + c.x * 0.02) * 5
        k.drawCircle({
          pos: k.vec2(cx, c.y + bob),
          radius: 13,
          color: k.rgb(250, 204, 21),
          outline: { width: 3, color: k.rgb(120, 53, 15) },
        })
        k.drawCircle({
          pos: k.vec2(cx - 3, c.y + bob - 3),
          radius: 4,
          color: k.rgb(255, 255, 220),
        })
      }

      // Clean fuel bar right near the bottom safe zone (NEVER hits top HUD!)
      const barW = 140
      k.drawRect({
        pos: k.vec2(W / 2, H - 32),
        width: barW + 8,
        height: 14,
        radius: 7,
        anchor: 'center',
        color: k.rgb(24, 16, 16),
        outline: { width: 2, color: k.rgb(...pal.accentRgb) },
      })
      if (fuel > 0.02) {
        k.drawRect({
          pos: k.vec2(W / 2 - barW / 2, H - 32),
          width: (fuel / FUEL_MAX) * barW,
          height: 8,
          radius: 4,
          anchor: 'left',
          color: k.rgb(...pal.accentRgb),
        })
      }
    })

    function isFootOverGap(px: number) {
      // Forgiving foot width so ledges feel fair!
      const footL = px - 10
      const footR = px + 10
      return gaps.some((g) => !g.fell && footL > g.x && footR < g.x + g.w)
    }

    function doJump() {
      onGround = false
      coyoteT = 0
      bufferT = 0
      vy = -535
      sfx.jump()
      spawnParticles(k, session, PLAYER_X, GROUND_Y, [253, 224, 71], 6, 120, 220, 5)
    }

    function fallOut() {
      lives--
      emitHud()
      sfx.hit()
      screenFlash(k, session, pal.danger, 0.28, 10, 0.28)
      if (lives <= 0) {
        session.lose(score)
        return
      }
      vy = 0
      onGround = true
      holding = false
      fuel = FUEL_MAX
      player.pos.y = GROUND_Y - PLAYER_HALF
      const px = PLAYER_X + scroll
      for (const g of gaps) {
        if (px + 180 > g.x) g.counted = true
        if (px + 40 > g.x && px - 40 < g.x + g.w) g.fell = true
      }
    }

    session.onTick((dt) => {
      animT += dt
      for (const c of clouds) {
        c.x -= c.spd * dt
        if (c.x + c.w < -20) c.x = W + 20
      }
      if (session.phase === 'ready') {
        player.pos.y = GROUND_Y - PLAYER_HALF - Math.abs(Math.sin(animT * 6)) * 5
      }
    })

    session.onUpdate((dt) => {
      const speed = Math.min(440, 200 + score * 9)
      scroll += speed * dt
      const px = PLAYER_X + scroll

      if (bufferT > 0) bufferT -= dt

      if (onGround) {
        coyoteT = 0.1
        fuel = Math.min(FUEL_MAX, fuel + 2.4 * dt)
        if (bufferT > 0) {
          doJump()
        } else if (isFootOverGap(px)) {
          onGround = false
          vy = 60
        }
      } else {
        if (coyoteT > 0) {
          coyoteT -= dt
          if (bufferT > 0) doJump()
        }
        const thrusting = holding && fuel > 0 && vy > -260
        if (thrusting) {
          fuel = Math.max(0, fuel - dt)
          vy -= 1850 * dt
          vy = Math.max(vy, -520)
          if (k.rand(0, 1) < 0.45) {
            spawnParticles(k, session, PLAYER_X - 4, player.pos.y + 20, [251, 146, 60], 1, 70, 260, 5)
          }
        } else {
          vy += 1500 * dt
        }
        vy = Math.min(vy, 880)
        player.pos.y += vy * dt

        if (player.pos.y < CEILING_Y) {
          player.pos.y = CEILING_Y
          if (vy < 0) vy = 0
        }

        const overGap = isFootOverGap(px)
        if (player.pos.y >= GROUND_Y - PLAYER_HALF && !overGap && vy >= 0) {
          player.pos.y = GROUND_Y - PLAYER_HALF
          vy = 0
          onGround = true
          landSquash = 0.16
          spawnParticles(k, session, PLAYER_X, GROUND_Y, [215, 180, 130], 5, 100, 240, 4)
        }
      }

      // Squash & stretch juice
      if (landSquash > 0) {
        landSquash -= dt
        const p = landSquash / 0.16
        player.scale = k.vec2(0.62 * (1 + p * 0.25), 0.62 * (1 - p * 0.28))
      } else if (!onGround) {
        player.scale = k.vec2(vy < 0 ? 0.56 : 0.6, vy < 0 ? 0.7 : 0.65)
      } else {
        player.scale = k.vec2(0.62, 0.62 + Math.sin(animT * 12) * 0.03)
      }

      if (player.pos.y > H + 30) {
        fallOut()
        return
      }

      // Score gaps cleared
      for (const g of gaps) {
        if (!g.counted && g.x + g.w < px - 14) {
          g.counted = true
          score++
          sfx.score(1)
          emitHud()
        }
      }

      // Collect coins
      for (const c of coins) {
        if (c.taken) continue
        const cx = c.x - scroll
        if (Math.hypot(cx - PLAYER_X, c.y - player.pos.y) < 38) {
          c.taken = true
          score += 2
          sfx.bonus()
          spawnRing(k, session, cx, c.y, [250, 204, 21], 10, 38, 0.24, 3)
          popupText(k, session, cx, c.y - 18, '+2', [250, 204, 21], 17)
          emitHud()
        }
      }

      while (nextGapAt < scroll + W * 1.6) addGap()
      while (gaps.length && gaps[0].x + gaps[0].w < scroll - 120) gaps.shift()
      while (coins.length && coins[0].x < scroll - 80) coins.shift()
    })

    const input = createGameInput(k)
    input.onPress(() => {
      if (session.phase === 'ready') {
        session.start()
        return
      }
      if (session.phase !== 'playing') return
      holding = true
      bufferT = 0.13
    })
    input.onRelease(() => {
      holding = false
    })

    session.onCleanup(() => {
      input.cancel()
      k.destroyAll(TAG)
    })

    emitHud()
  },
}

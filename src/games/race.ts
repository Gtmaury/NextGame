import type { MiniGameDef } from '../types'
import { sfx } from '../runtime/audio'
import { loadGameSprites } from './assets'
import { getCatalogEntry } from './catalog'
import { addBackdropGlow, popupText, screenFlash, spawnParticles, spawnRing } from './fx'
import { createGameInput, dist } from './input'

interface BoardTarget {
  x: number
  y: number
  ttl: number
  maxTtl: number
  sprite: any
}

/**
 * Reimagined as BLITZ: multi-target reflex board rush!
 * Distinct from Tap Dot: 3 simultaneous targets, accuracy frenzy multiplier, and time bonuses!
 */
export const game: MiniGameDef = {
  id: 'race',
  sprites: ['race-target', 'stars-star'],
  async preload(k) {
    await loadGameSprites(k, game.id)
  },
  mount(k, session) {
    const entry = getCatalogEntry(game.id)
    const pal = entry.palette
    const TAG = game.id
    const W = session.width
    const H = session.height
    const MAX_TIME = entry.startTime ?? 12
    const TOP = session.playTop + 52
    const BOT = H - 62
    k.setBackground(...pal.bg)

    addBackdropGlow(k, session, pal.accentRgb, W / 2, H * 0.52, 230, 0.08)

    let score = 0
    let combo = 0
    let maxCombo = 0
    let remaining = MAX_TIME
    const targets: BoardTarget[] = []

    function emitHud() {
      session.hud({
        score,
        combo,
        level: 1 + Math.floor(score / 10),
        time: remaining,
        maxTime: MAX_TIME,
      })
    }

    function spawnOne() {
      let x = k.rand(64, W - 64)
      let y = k.rand(TOP, BOT)
      for (let tries = 0; tries < 20; tries++) {
        const cx = k.rand(64, W - 64)
        const cy = k.rand(TOP, BOT)
        if (targets.every((t) => Math.hypot(cx - t.x, cy - t.y) > 106)) {
          x = cx
          y = cy
          break
        }
      }
      const maxTtl = Math.max(1.4, 3.2 - score * 0.03)
      const sp = k.add([
        k.sprite('race-target'),
        k.pos(x, y),
        k.anchor('center'),
        k.scale(0.68),
        k.z(8),
        TAG,
      ])
      targets.push({ x, y, ttl: maxTtl, maxTtl, sprite: sp })
    }

    function fillBoard() {
      const desired = score >= 14 ? 4 : 3
      while (targets.length < desired) spawnOne()
    }

    session.onDraw(() => {
      // Crisp geometric speed grid background
      for (let i = 0; i < 6; i++) {
        k.drawLine({
          p1: k.vec2(0, TOP + i * 95),
          p2: k.vec2(W, TOP + i * 95),
          width: 1,
          color: k.rgb(...pal.accentRgb),
          opacity: 0.08,
        })
      }
      for (const t of targets) {
        const r = t.ttl / t.maxTtl
        k.drawCircle({
          pos: k.vec2(t.x, t.y),
          radius: 26 + r * 18,
          fill: false,
          outline: {
            width: 3,
            color: r < 0.3 ? k.rgb(...pal.danger) : k.rgb(...pal.accentRgb),
            opacity: 0.55,
          },
        })
      }
    })

    session.onTick(() => {
      if (session.phase === 'ready') {
        const s = 0.68 + Math.sin(performance.now() * 0.006) * 0.05
        for (const t of targets) t.sprite.scale = k.vec2(s, s)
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

      for (let i = targets.length - 1; i >= 0; i--) {
        const t = targets[i]
        t.ttl -= dt
        const p = Math.max(0.45, Math.min(1, t.ttl / t.maxTtl))
        t.sprite.scale = k.vec2(0.5 + p * 0.26)
        if (t.ttl <= 0) {
          t.sprite.destroy()
          targets.splice(i, 1)
          combo = 0
          spawnOne()
        }
      }
      fillBoard()
      emitHud()
    })

    const input = createGameInput(k)
    input.onPress((p) => {
      if (session.phase === 'ready') {
        session.start()
        return
      }
      if (session.phase !== 'playing') return

      let bestIdx = -1
      let bestDist = 52
      for (let i = 0; i < targets.length; i++) {
        const d = dist(p, targets[i])
        if (d < bestDist) {
          bestDist = d
          bestIdx = i
        }
      }

      if (bestIdx >= 0) {
        const hit = targets[bestIdx]
        hit.sprite.destroy()
        targets.splice(bestIdx, 1)
        combo++
        maxCombo = Math.max(maxCombo, combo)
        const mult = combo >= 8 ? 2 : 1
        score += mult
        const gain = combo % 5 === 0 ? 1.4 : 0.62
        remaining = Math.min(MAX_TIME, remaining + gain)
        if (combo % 5 === 0) {
          sfx.bonus()
          popupText(k, session, hit.x, hit.y - 24, `+${gain.toFixed(1)}s`, [250, 204, 21], 19)
        } else {
          sfx.score(combo)
          popupText(k, session, hit.x, hit.y - 20, mult > 1 ? '+2' : '+1', [255, 255, 255], 18)
        }
        spawnParticles(k, session, hit.x, hit.y, pal.accentRgb, 9, 190, 180, 5)
        spawnRing(k, session, hit.x, hit.y, [255, 255, 255], 14, 52, 0.22, 3)
        fillBoard()
        emitHud()
      } else {
        // Light penalty for blind spamming
        combo = 0
        remaining = Math.max(0, remaining - 0.5)
        sfx.miss()
        screenFlash(k, session, pal.danger, 0.16, 4, 0.16)
        spawnRing(k, session, p.x, p.y, pal.danger, 8, 32, 0.2, 2.5)
        emitHud()
      }
    })

    fillBoard()
    session.onCleanup(() => {
      input.cancel()
      k.destroyAll(TAG)
    })
    emitHud()
  },
}

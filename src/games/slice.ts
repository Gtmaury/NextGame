import type { MiniGameDef } from '../types'
import { sfx } from '../runtime/audio'
import { loadGameSprites } from './assets'
import { getCatalogEntry } from './catalog'
import { addBackdropGlow, popupText, screenFlash, spawnParticles, spawnRing } from './fx'
import { createGameInput } from './input'

interface TossObj {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vr: number
  r: number
  bad: boolean
  sliced: boolean
  sprite: any
}

interface Half {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vr: number
  life: number
  color: [number, number, number]
}

export const game: MiniGameDef = {
  id: 'slice',
  sprites: ['slice-fruit', 'catch-fruit', 'catch-bomb'],
  async preload(k) {
    await loadGameSprites(k, game.id)
  },
  mount(k, session) {
    const entry = getCatalogEntry(game.id)
    const pal = entry.palette
    const TAG = game.id
    const W = session.width
    const H = session.height
    const GRAVITY = 560
    k.setBackground(...pal.bg)

    addBackdropGlow(k, session, pal.accentRgb, W / 2, H * 0.55, 220, 0.09)

    let lives = entry.initialLives
    let score = 0
    let combo = 0
    let maxCombo = 0
    let spawnT = 0.45
    let dragging = false
    let sliceStreak = 0
    let lastPos: { x: number; y: number } | null = null
    const objs: TossObj[] = []
    const halves: Half[] = []
    const trail: { x: number; y: number; life: number }[] = []

    function emitHud() {
      session.hud({
        lives,
        maxLives: entry.initialLives,
        score,
        combo,
        level: 1 + Math.floor(score / 8),
      })
    }

    function segHitsCircle(x0: number, y0: number, x1: number, y1: number, cx: number, cy: number, r: number) {
      const dx = x1 - x0
      const dy = y1 - y0
      const len2 = dx * dx + dy * dy || 1
      const t = Math.max(0, Math.min(1, ((cx - x0) * dx + (cy - y0) * dy) / len2))
      const px = x0 + t * dx
      const py = y0 + t * dy
      return (cx - px) ** 2 + (cy - py) ** 2 <= r * r
    }

    function spawnToss(bad: boolean) {
      const x = k.rand(84, W - 84)
      const y = H + 42
      const vx = ((W / 2) - x) * k.rand(0.45, 0.9) + k.rand(-55, 55)
      const vy = -k.rand(580, 710)
      const useTomato = k.rand(0, 1) < 0.5
      const spName = bad ? 'catch-bomb' : useTomato ? 'slice-fruit' : 'catch-fruit'
      const sp = k.add([
        k.sprite(spName),
        k.pos(x, y),
        k.anchor('center'),
        k.scale(bad ? 0.72 : 0.76),
        k.rotate(0),
        k.z(8),
        TAG,
      ])
      objs.push({
        x, y, vx, vy,
        rot: 0,
        vr: k.rand(-180, 180),
        r: bad ? 30 : 34,
        bad,
        sliced: false,
        sprite: sp,
      })
    }

    session.onDraw(() => {
      // Split fruit halves flying apart!
      for (const h of halves) {
        k.drawCircle({
          pos: k.vec2(h.x, h.y),
          radius: 16 * (h.life / 0.55),
          color: k.rgb(...h.color),
          opacity: h.life / 0.55,
          outline: { width: 2, color: k.rgb(20, 10, 14), opacity: h.life / 0.55 },
        })
      }

      // Tapered glowing blade ribbon
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1]
        const b = trail[i]
        const ratio = Math.max(0, b.life / 0.2)
        k.drawLine({
          p1: k.vec2(a.x, a.y),
          p2: k.vec2(b.x, b.y),
          width: 2 + ratio * 10,
          color: k.rgb(255, 244, 248),
          opacity: ratio,
        })
      }
    })

    function handleCut(x0: number, y0: number, x1: number, y1: number) {
      let cutNow = 0
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i]
        if (o.sliced) continue
        if (!segHitsCircle(x0, y0, x1, y1, o.x, o.y, o.r + 12)) continue
        o.sliced = true
        o.sprite.destroy()
        objs.splice(i, 1)

        if (o.bad) {
          lives--
          combo = 0
          sfx.hit()
          screenFlash(k, session, pal.danger, 0.35, 14, 0.32)
          spawnParticles(k, session, o.x, o.y, [255, 120, 60], 22, 280, 320, 8)
          spawnRing(k, session, o.x, o.y, [255, 80, 100], 18, 92, 0.35, 5)
          session.hitStop(0.06)
          emitHud()
          if (lives <= 0) {
            session.lose(score, { maxCombo })
            return
          }
          continue
        }

        cutNow++
        sliceStreak++
        score++
        combo++
        maxCombo = Math.max(maxCombo, combo)
        sfx.slice()
        spawnParticles(k, session, o.x, o.y, pal.accentRgb, 12, 220, 360, 6)
        spawnRing(k, session, o.x, o.y, [255, 255, 255], 12, 50, 0.22, 3)
        halves.push(
          { x: o.x - 6, y: o.y, vx: o.vx - 90, vy: -120, rot: 0, vr: -240, life: 0.55, color: [244, 63, 94] },
          { x: o.x + 6, y: o.y, vx: o.vx + 90, vy: -120, rot: 0, vr: 240, life: 0.55, color: [255, 120, 140] },
        )
        if (sliceStreak >= 2) {
          score++
          popupText(k, session, o.x, o.y - 24, `COMBO x${sliceStreak}!`, [250, 204, 21], 17, 50)
          sfx.bonus()
        } else {
          popupText(k, session, o.x, o.y - 18, '+1', [255, 240, 244], 18)
        }
        emitHud()
      }
      if (cutNow > 0) session.shake(Math.min(7, cutNow * 3))
    }

    session.onTick((dt) => {
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].life -= dt
        if (trail[i].life <= 0) trail.splice(i, 1)
      }
      for (let i = halves.length - 1; i >= 0; i--) {
        const h = halves[i]
        h.life -= dt
        h.vy += GRAVITY * dt
        h.x += h.vx * dt
        h.y += h.vy * dt
        if (h.life <= 0) halves.splice(i, 1)
      }
    })

    session.onUpdate((dt) => {
      spawnT -= dt
      if (spawnT <= 0) {
        const count = 1 + (score >= 6 ? 1 : 0) + (score >= 16 && k.rand(0, 1) < 0.5 ? 1 : 0)
        for (let i = 0; i < count; i++) {
          const isBomb = score >= 3 && k.rand(0, 1) < Math.min(0.28, 0.1 + score * 0.008)
          spawnToss(isBomb)
        }
        spawnT = Math.max(0.75, 1.55 - score * 0.028)
      }

      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i]
        o.vy += GRAVITY * dt
        o.x += o.vx * dt
        o.y += o.vy * dt
        o.rot += o.vr * dt
        o.sprite.pos.x = o.x
        o.sprite.pos.y = o.y
        o.sprite.angle = o.rot

        if (o.vy > 0 && o.y > H + 56) {
          o.sprite.destroy()
          objs.splice(i, 1)
          if (!o.bad) {
            lives--
            combo = 0
            sfx.miss()
            screenFlash(k, session, pal.danger, 0.18, 6, 0.22)
            emitHud()
            if (lives <= 0) {
              session.lose(score, { maxCombo })
              return
            }
          }
        }
      }
    })

    const input = createGameInput(k)
    input.onPress((p) => {
      if (session.phase === 'ready') {
        session.start()
        return
      }
      if (session.phase !== 'playing') return
      dragging = true
      sliceStreak = 0
      lastPos = p
      trail.push({ x: p.x, y: p.y, life: 0.2 })
    })
    input.onMove((p) => {
      if (!dragging || !lastPos || session.phase !== 'playing') return
      trail.push({ x: p.x, y: p.y, life: 0.2 })
      if (trail.length > 22) trail.shift()
      handleCut(lastPos.x, lastPos.y, p.x, p.y)
      lastPos = p
    })
    input.onRelease(() => {
      dragging = false
      lastPos = null
      sliceStreak = 0
    })

    session.onCleanup(() => {
      input.cancel()
      k.destroyAll(TAG)
    })

    emitHud()
  },
}

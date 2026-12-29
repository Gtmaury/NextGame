import type { MiniGameDef } from '../types'
import { sfx } from '../runtime/audio'
import { loadGameSprites } from './assets'
import { getCatalogEntry } from './catalog'
import { addStarfield, popupText, screenFlash, spawnParticles, spawnRing } from './fx'
import { createGameInput, dist } from './input'

interface SpaceObj {
  kind: 'star' | 'bonus' | 'hazard'
  x: number
  y: number
  vx: number
  vy: number
  age: number
  phase: number
  sprite: any
}

export const game: MiniGameDef = {
  id: 'stars',
  sprites: ['stars-star', 'tapdot-skull'],
  async preload(k) {
    await loadGameSprites(k, game.id)
  },
  mount(k, session) {
    const entry = getCatalogEntry(game.id)
    const pal = entry.palette
    const TAG = game.id
    const W = session.width
    const H = session.height
    const MAX_TIME = entry.startTime ?? 10
    k.setBackground(...pal.bg)

    addStarfield(k, session, [254, 240, 138], 32, 16)

    let score = 0
    let combo = 0
    let maxCombo = 0
    let remaining = MAX_TIME
    let spawnT = 0.4
    const objs: SpaceObj[] = []

    function emitHud() {
      session.hud({
        score,
        combo,
        level: 1 + Math.floor(score / 6),
        time: remaining,
        maxTime: MAX_TIME,
      })
    }

    function spawnObj(kind: SpaceObj['kind']) {
      const spd = Math.min(260, 98 + score * 4.5) * k.rand(0.88, 1.15) * (kind === 'bonus' ? 0.85 : 1)
      const x = k.rand(46, W - 46)
      const y = session.playTop - 22
      const sp = k.add([
        k.sprite(kind === 'hazard' ? 'tapdot-skull' : 'stars-star'),
        k.pos(x, y),
        k.anchor('center'),
        k.scale(kind === 'bonus' ? 0.72 : kind === 'hazard' ? 0.56 : 0.58),
        k.rotate(0),
        k.z(kind === 'bonus' ? 9 : 7),
        TAG,
      ])
      objs.push({
        kind,
        x, y,
        vx: k.rand(-52, 52),
        vy: spd,
        age: 0,
        phase: k.rand(0, Math.PI * 2),
        sprite: sp,
      })
    }

    // Hollow pulsing outline ring for bonus stars (FIXED: fill: false!)
    session.onDraw(() => {
      for (const o of objs) {
        if (o.kind !== 'bonus') continue
        const r = 34 + Math.sin(o.age * 9) * 5
        k.drawCircle({
          pos: k.vec2(o.x, o.y),
          radius: r,
          fill: false,
          outline: { width: 3, color: k.rgb(250, 204, 21), opacity: 0.85 },
        })
      }
    })

    session.onTick((dt) => {
      if (session.phase === 'ready') {
        for (const o of objs) o.sprite.angle += 60 * dt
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

      spawnT -= dt
      if (spawnT <= 0) {
        const count = 1 + (score >= 10 ? 1 : 0)
        for (let i = 0; i < count; i++) {
          const hazardChance = score >= 3 ? Math.min(0.32, 0.14 + score * 0.01) : 0
          const r = k.rand(0, 1)
          if (r < hazardChance) spawnObj('hazard')
          else if (r > 0.88) spawnObj('bonus')
          else spawnObj('star')
        }
        spawnT = Math.max(0.45, 1.0 - score * 0.02)
      }

      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i]
        o.age += dt
        o.y += o.vy * dt
        o.x += o.vx * dt + Math.sin(o.age * 2.4 + o.phase) * 14 * dt
        if (o.x < 34 || o.x > W - 34) {
          o.vx *= -1
          o.x = Math.max(34, Math.min(W - 34, o.x))
        }
        o.sprite.pos.x = o.x
        o.sprite.pos.y = o.y
        o.sprite.angle += (o.kind === 'hazard' ? -150 : 110) * dt

        if (o.y > H - 14) {
          o.sprite.destroy()
          objs.splice(i, 1)
          if (o.kind !== 'hazard') {
            combo = 0
            remaining = Math.max(0, remaining - 0.8)
            popupText(k, session, o.x, H - 52, '-0.8s', pal.danger, 15, 28)
          }
        }
      }

      emitHud()
    })

    const input = createGameInput(k)
    input.onPress((p) => {
      if (session.phase === 'ready') {
        session.start()
        return
      }
      if (session.phase !== 'playing') return

      // Always prioritize rewarding stars over nearby hazards when overlapping!
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i]
        if (o.kind === 'hazard') continue
        const rad = o.kind === 'bonus' ? 62 : 52
        if (dist(p, o) < rad) {
          o.sprite.destroy()
          objs.splice(i, 1)
          const pts = o.kind === 'bonus' ? 3 : 1
          score += pts
          combo++
          maxCombo = Math.max(maxCombo, combo)
          const gain = o.kind === 'bonus' ? 2.6 : Math.min(1.5, 0.9 + combo * 0.05)
          remaining = Math.min(MAX_TIME + 4, remaining + gain)
          if (o.kind === 'bonus') sfx.bonus()
          else sfx.score(combo)
          spawnParticles(k, session, o.x, o.y, [250, 204, 21], o.kind === 'bonus' ? 16 : 10, 210, 180, 6)
          spawnRing(k, session, o.x, o.y, [254, 240, 138], 14, 58, 0.25, 3)
          popupText(k, session, o.x, o.y - 24, `+${gain.toFixed(1)}s`, [254, 240, 138], 17)
          emitHud()
          return
        }
      }

      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i]
        if (o.kind !== 'hazard') continue
        if (dist(p, o) < 44) {
          o.sprite.destroy()
          objs.splice(i, 1)
          combo = 0
          remaining = Math.max(0, remaining - 2)
          sfx.hit()
          screenFlash(k, session, pal.danger, 0.28, 10, 0.26)
          spawnParticles(k, session, o.x, o.y, pal.danger, 14, 220, 260, 6)
          popupText(k, session, o.x, o.y - 22, '-2s', pal.danger, 19)
          emitHud()
          return
        }
      }
    })

    spawnObj('star')
    spawnObj('star')
    session.onCleanup(() => {
      input.cancel()
      k.destroyAll(TAG)
    })
    emitHud()
  },
}

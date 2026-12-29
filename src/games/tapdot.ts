import type { MiniGameDef } from '../types'
import { sfx } from '../runtime/audio'
import { loadGameSprites } from './assets'
import { getCatalogEntry } from './catalog'
import { addBackdropGlow, popupText, screenFlash, spawnParticles, spawnRing } from './fx'
import { createGameInput, dist } from './input'

export const game: MiniGameDef = {
  id: 'tapdot',
  sprites: ['tapdot-target', 'tapdot-skull', 'stars-star'],
  async preload(k) {
    await loadGameSprites(k, game.id)
  },
  mount(k, session) {
    const entry = getCatalogEntry(game.id)
    const pal = entry.palette
    const TAG = game.id
    const W = session.width
    const H = session.height
    const TOP = session.playTop + 44
    const BOT = H - 56
    k.setBackground(...pal.bg)

    addBackdropGlow(k, session, pal.accentRgb, W / 2, H * 0.5, 190, 0.08)

    let lives = entry.initialLives
    let score = 0
    let combo = 0
    let maxCombo = 0
    let target: { x: number; y: number; vx: number; vy: number; ttl: number; maxTtl: number; bonus: boolean; sprite: any } | null = null
    let decoys: { x: number; y: number; sprite: any }[] = []

    function emitHud() {
      session.hud({
        lives,
        maxLives: entry.initialLives,
        score,
        combo,
        level: 1 + Math.floor(score / 6),
      })
    }

    function clearAll() {
      if (target) {
        target.sprite.destroy()
        target = null
      }
      for (const d of decoys) d.sprite.destroy()
      decoys = []
    }

    function spawn() {
      clearAll()
      const bonus = score >= 4 && k.rand(0, 1) < 0.16
      const x = k.rand(64, W - 64)
      const y = k.rand(TOP, BOT)
      const ang = k.rand(0, Math.PI * 2)
      const spd = Math.min(115, 18 + score * 2.6)
      const maxTtl = Math.max(0.75, 1.85 - score * 0.04)
      const sp = k.add([
        k.sprite(bonus ? 'stars-star' : 'tapdot-target'),
        k.pos(x, y),
        k.anchor('center'),
        k.scale(bonus ? 0.78 : 0.74),
        k.rotate(0),
        k.z(8),
        TAG,
      ])
      target = {
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        ttl: maxTtl,
        maxTtl,
        bonus,
        sprite: sp,
      }

      // Distinct skull-X decoys from score 4 (colorblind safe!)
      const n = score >= 16 ? 3 : score >= 9 ? 2 : score >= 4 ? 1 : 0
      const avoid = [{ x, y }]
      for (let i = 0; i < n; i++) {
        for (let tries = 0; tries < 16; tries++) {
          const dx = k.rand(56, W - 56)
          const dy = k.rand(TOP, BOT)
          if (avoid.some((a) => Math.hypot(dx - a.x, dy - a.y) < 118)) continue
          const dsp = k.add([
            k.sprite('tapdot-skull'),
            k.pos(dx, dy),
            k.anchor('center'),
            k.scale(0.62),
            k.rotate(0),
            k.z(6),
            TAG,
          ])
          decoys.push({ x: dx, y: dy, sprite: dsp })
          avoid.push({ x: dx, y: dy })
          break
        }
      }
    }

    // Shrinking countdown ring right around the target!
    session.onDraw(() => {
      if (!target) return
      const ratio = Math.max(0, target.ttl / target.maxTtl)
      const ringR = 28 + ratio * 30
      k.drawCircle({
        pos: k.vec2(target.x, target.y),
        radius: ringR,
        fill: false,
        outline: {
          width: ratio < 0.3 ? 4 : 3,
          color: ratio < 0.3 ? k.rgb(...pal.danger) : target.bonus ? k.rgb(250, 204, 21) : k.rgb(...pal.accentRgb),
          opacity: 0.35 + (1 - ratio) * 0.55,
        },
      })
    })

    function takeMiss(x?: number, y?: number) {
      lives--
      combo = 0
      sfx.miss()
      screenFlash(k, session, pal.danger, 0.24, 9, 0.26)
      if (x != null && y != null) {
        spawnRing(k, session, x, y, pal.danger, 10, 44, 0.28, 3)
      }
      emitHud()
      if (lives <= 0) {
        clearAll()
        session.lose(score, { maxCombo })
      } else {
        spawn()
      }
    }

    session.onTick((dt) => {
      if (!target) return
      if (session.phase === 'ready') {
        target.sprite.scale = k.vec2(0.74 + Math.sin(performance.now() * 0.006) * 0.06)
        return
      }
      for (const d of decoys) {
        d.sprite.angle = Math.sin(performance.now() * 0.005 + d.x) * 10
      }
      if (target.bonus) target.sprite.angle += 120 * dt
    })

    session.onUpdate((dt) => {
      if (!target) return
      target.x += target.vx * dt
      target.y += target.vy * dt
      if (target.x < 52 || target.x > W - 52) {
        target.vx *= -1
        target.x = Math.max(52, Math.min(W - 52, target.x))
      }
      if (target.y < TOP || target.y > BOT) {
        target.vy *= -1
        target.y = Math.max(TOP, Math.min(BOT, target.y))
      }
      target.sprite.pos.x = target.x
      target.sprite.pos.y = target.y
      target.ttl -= dt
      if (target.ttl <= 0) takeMiss(target.x, target.y)
    })

    const input = createGameInput(k)
    input.onPress((p) => {
      if (session.phase === 'ready') {
        session.start()
        return
      }
      if (session.phase !== 'playing' || !target) return
      if (dist(p, target) < 58) {
        const pts = target.bonus ? 3 : 1
        score += pts
        combo++
        maxCombo = Math.max(maxCombo, combo)
        if (target.bonus) sfx.bonus()
        else sfx.score(combo)
        spawnParticles(k, session, target.x, target.y, target.bonus ? [250, 204, 21] : pal.accentRgb, 12, 200, 220, 6)
        spawnRing(k, session, target.x, target.y, [255, 255, 255], 16, 62, 0.25, 3)
        popupText(k, session, target.x, target.y - 24, `+${pts}`, target.bonus ? [250, 204, 21] : [255, 255, 255], 19)
        emitHud()
        spawn()
        return
      }
      for (const d of decoys) {
        if (dist(p, d) < 42) {
          sfx.hit()
          spawnParticles(k, session, d.x, d.y, pal.danger, 14, 220, 280, 6)
          takeMiss(d.x, d.y)
          return
        }
      }
      // Show clear miss ring where player clicked!
      takeMiss(p.x, p.y)
    })

    spawn()
    session.onCleanup(() => {
      input.cancel()
      k.destroyAll(TAG)
    })
    emitHud()
  },
}

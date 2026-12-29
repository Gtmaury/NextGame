import type { MiniGameDef } from '../types'
import { sfx } from '../runtime/audio'
import { loadGameSprites } from './assets'
import { getCatalogEntry } from './catalog'
import { addBackdropGlow, popupText, screenFlash, spawnParticles, spawnRing } from './fx'
import { createGameInput } from './input'

interface FallItem {
  kind: 'fruit' | 'star' | 'bomb'
  x: number
  y: number
  vy: number
  phase: number
  age: number
  sprite: any
}

export const game: MiniGameDef = {
  id: 'catch',
  sprites: ['catch-paddle', 'catch-fruit', 'catch-bomb', 'stars-star'],
  async preload(k) {
    await loadGameSprites(k, game.id)
  },
  mount(k, session) {
    const entry = getCatalogEntry(game.id)
    const pal = entry.palette
    const TAG = game.id
    const W = session.width
    const H = session.height
    const PADDLE_Y = H - 86
    const PADDLE_HALF = 46
    k.setBackground(...pal.bg)

    addBackdropGlow(k, session, pal.accentRgb, W / 2, H * 0.62, 230, 0.08)

    let lives = entry.initialLives
    let score = 0
    let combo = 0
    let maxCombo = 0
    let spawnT = 0.45
    let paddleX = W / 2
    let lastPaddleX = W / 2
    const items: FallItem[] = []

    const paddle = k.add([
      k.sprite('catch-paddle'),
      k.pos(paddleX, PADDLE_Y),
      k.anchor('center'),
      k.scale(1.05),
      k.rotate(0),
      k.z(10),
      TAG,
    ])

    function emitHud() {
      session.hud({
        lives,
        maxLives: entry.initialLives,
        score,
        combo,
        level: 1 + Math.floor(score / 10),
      })
    }

    function spawnItem(kind: FallItem['kind']) {
      const spName = kind === 'bomb' ? 'catch-bomb' : kind === 'star' ? 'stars-star' : 'catch-fruit'
      const x = k.rand(42, W - 42)
      const sp = k.add([
        k.sprite(spName),
        k.pos(x, session.playTop - 20),
        k.anchor('center'),
        k.scale(kind === 'star' ? 0.48 : 0.56),
        k.rotate(0),
        k.z(6),
        TAG,
      ])
      const level = 1 + Math.floor(score / 10)
      items.push({
        kind,
        x,
        y: session.playTop - 20,
        vy: Math.min(480, 210 + level * 26) * k.rand(0.9, 1.15),
        phase: k.rand(0, Math.PI * 2),
        age: 0,
        sprite: sp,
      })
    }

    // Subtle ground danger glow line
    session.onDraw(() => {
      k.drawLine({
        p1: k.vec2(20, H - 36),
        p2: k.vec2(W - 20, H - 36),
        width: 2,
        color: k.rgb(...pal.danger),
        opacity: 0.25,
      })
    })

    const input = createGameInput(k)

    session.onTick((dt) => {
      // Clean dual-mode input: releasing arrow keys NEVER snaps back to mouse!
      lastPaddleX = paddleX
      if (input.device === 'keyboard') {
        if (input.isKeyDown('arrowleft') || input.isKeyDown('a')) paddleX -= 540 * dt
        if (input.isKeyDown('arrowright') || input.isKeyDown('d')) paddleX += 540 * dt
      } else if (input.hasPointer) {
        const target = input.pos().x
        paddleX += (target - paddleX) * Math.min(1, dt * 22)
      }
      paddleX = Math.max(PADDLE_HALF, Math.min(W - PADDLE_HALF, paddleX))
      paddle.pos.x = paddleX
      paddle.angle = Math.max(-12, Math.min(12, (paddleX - lastPaddleX) * 1.1))
      paddle.scale.x += (1.05 - paddle.scale.x) * Math.min(1, dt * 12)
      paddle.scale.y += (1.05 - paddle.scale.y) * Math.min(1, dt * 12)
    })

    session.onUpdate((dt) => {
      const level = 1 + Math.floor(score / 10)
      const wind = Math.min(90, (level - 1) * 18)

      spawnT -= dt
      if (spawnT <= 0) {
        const roll = k.rand(0, 1)
        const bombChance = level >= 2 ? Math.min(0.32, 0.14 + level * 0.025) : 0.06
        if (roll < bombChance) spawnItem('bomb')
        else if (roll > 0.9) spawnItem('star')
        else spawnItem('fruit')
        spawnT = Math.max(0.38, 0.9 - level * 0.06)
      }

      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i]
        it.age += dt
        it.y += it.vy * dt
        it.x += Math.sin(it.age * 2.4 + it.phase) * wind * dt
        it.x = Math.max(28, Math.min(W - 28, it.x))
        it.sprite.pos.x = it.x
        it.sprite.pos.y = it.y
        it.sprite.angle = it.kind === 'star' ? it.age * 160 : Math.sin(it.age * 6 + it.phase) * 16

        // Catch check with forgiving paddle width
        const hitX = Math.abs(it.x - paddleX) <= PADDLE_HALF + 16
        const hitY = Math.abs(it.y - PADDLE_Y) <= 30
        if (hitX && hitY) {
          it.sprite.destroy()
          items.splice(i, 1)
          if (it.kind === 'bomb') {
            lives--
            combo = 0
            sfx.hit()
            screenFlash(k, session, pal.danger, 0.34, 12, 0.3)
            spawnParticles(k, session, it.x, it.y, [255, 110, 60], 18, 250, 320, 7)
            session.hitStop(0.05)
            emitHud()
            if (lives <= 0) {
              session.lose(score, { maxCombo })
              return
            }
            continue
          }

          const pts = it.kind === 'star' ? 3 : 1
          score += pts
          combo++
          maxCombo = Math.max(maxCombo, combo)
          paddle.scale = k.vec2(1.24, 0.88)
          if (it.kind === 'star') {
            sfx.bonus()
            spawnRing(k, session, it.x, it.y, [250, 204, 21], 14, 54, 0.28, 3)
            popupText(k, session, it.x, it.y - 24, '+3', [250, 204, 21], 20)
          } else {
            sfx.score(combo)
            spawnParticles(k, session, it.x, it.y, pal.accentRgb, 8, 160, 260, 5)
            popupText(k, session, it.x, it.y - 20, combo >= 5 ? `+1 x${combo}` : '+1', [255, 224, 236], 17)
          }
          emitHud()
          continue
        }

        // Missed item
        if (it.y > H - 24) {
          it.sprite.destroy()
          items.splice(i, 1)
          if (it.kind !== 'bomb') {
            lives--
            combo = 0
            sfx.miss()
            screenFlash(k, session, pal.danger, 0.2, 6, 0.22)
            popupText(k, session, it.x, H - 56, 'MISS', pal.danger, 14, 24)
            emitHud()
            if (lives <= 0) {
              session.lose(score, { maxCombo })
              return
            }
          }
        }
      }
    })

    input.onPress(() => {
      if (session.phase === 'ready') session.start()
    })

    session.onCleanup(() => {
      input.cancel()
      k.destroyAll(TAG)
    })

    emitHud()
  },
}

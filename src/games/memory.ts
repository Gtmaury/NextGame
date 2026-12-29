import type { MiniGameDef, Rgb } from '../types'
import { t } from '../i18n'
import { sfx } from '../runtime/audio'
import { getCatalogEntry } from './catalog'
import { addBackdropGlow, popupText, screenFlash, spawnParticles, spawnRing } from './fx'
import { createGameInput } from './input'

const PAD_COLORS: Rgb[] = [
  [244, 63, 94],  // 0: coral
  [56, 189, 248], // 1: sky
  [52, 211, 153], // 2: emerald
  [250, 204, 21], // 3: gold
]
const PAD_KEYS = ['1', '2', '3', '4']

export const game: MiniGameDef = {
  id: 'memory',
  sprites: [],
  async preload() {},
  mount(k, session) {
    const entry = getCatalogEntry(game.id)
    const pal = entry.palette
    const TAG = game.id
    const W = session.width
    const H = session.height
    const MAX_TIME = entry.startTime ?? 20
    k.setBackground(...pal.bg)

    addBackdropGlow(k, session, pal.accentRgb, W / 2, H * 0.48, 220, 0.1)

    let score = 0
    let remaining = MAX_TIME
    let sequence: number[] = []
    let userInput: number[] = []
    let phase: 'idle' | 'show' | 'input' | 'wait' = 'idle'
    let showIdx = 0
    let showTimer = 0
    let activePad = -1
    let padGlow = [0, 0, 0, 0]
    let started = false

    const size = 128
    const gap = 22
    const gridW = size * 2 + gap
    const ox = (W - gridW) / 2 + size / 2
    const oy = H * 0.43

    const padPos = [0, 1, 2, 3].map((i) => ({
      x: ox + (i % 2) * (size + gap),
      y: oy + Math.floor(i / 2) * (size + gap),
    }))

    function emitHud() {
      const badge =
        phase === 'show'
          ? t('watchPhase')
          : phase === 'input'
            ? t('repeatPhase')
            : undefined
      session.hud({
        score,
        level: Math.max(1, sequence.length),
        time: remaining,
        maxTime: MAX_TIME,
        statusBadge: badge,
        statusTone: phase === 'show' ? 'accent' : phase === 'input' ? 'success' : 'accent',
      })
    }

    // Crisp custom geometric pad rendering + symbol (colorblind safe!) + keycap label
    session.onDraw(() => {
      // Progress pips for current round
      if (sequence.length > 0) {
        const count = sequence.length
        const spacing = Math.min(24, (W - 80) / Math.max(1, count))
        const startX = W / 2 - ((count - 1) * spacing) / 2
        const pipY = oy - size / 2 - 44
        for (let i = 0; i < count; i++) {
          const done = phase === 'input' ? i < userInput.length : phase === 'show' ? i < showIdx : true
          k.drawCircle({
            pos: k.vec2(startX + i * spacing, pipY),
            radius: done ? 6 : 5,
            color: done ? k.rgb(...pal.accentRgb) : k.rgb(60, 74, 80),
            outline: { width: 2, color: done ? k.rgb(255, 255, 255) : k.rgb(90, 110, 115) },
          })
        }
      }

      for (let i = 0; i < 4; i++) {
        const { x, y } = padPos[i]
        const glow = padGlow[i]
        const c = PAD_COLORS[i]
        const scale = 1 + glow * 0.06
        const s = size * scale

        if (glow > 0.05) {
          k.drawRect({
            pos: k.vec2(x, y),
            width: s + 16,
            height: s + 16,
            radius: 22,
            anchor: 'center',
            color: k.rgb(...c),
            opacity: glow * 0.28,
          })
        }

        // Shadow base
        k.drawRect({
          pos: k.vec2(x, y + 6),
          width: s,
          height: s,
          radius: 18,
          anchor: 'center',
          color: k.rgb(Math.round(c[0] * 0.35), Math.round(c[1] * 0.35), Math.round(c[2] * 0.35)),
        })

        // Main pad face
        k.drawRect({
          pos: k.vec2(x, y + (glow > 0.2 ? 1 : 0)),
          width: s,
          height: s,
          radius: 18,
          anchor: 'center',
          color: k.rgb(...c),
          opacity: 0.48 + glow * 0.52,
          outline: {
            width: glow > 0.2 ? 4 : 3,
            color: glow > 0.2 ? k.rgb(255, 255, 255) : k.rgb(20, 26, 28),
          },
        })

        // Distinct inner shape per pad (colorblind accessible!)
        const symColor = k.rgb(255, 255, 255)
        const symOp = 0.55 + glow * 0.45
        if (i === 0) {
          // Diamond
          k.drawPolygon({
            pts: [k.vec2(x, y - 22), k.vec2(x + 22, y), k.vec2(x, y + 22), k.vec2(x - 22, y)],
            color: symColor,
            opacity: symOp,
          })
        } else if (i === 1) {
          // Circle
          k.drawCircle({
            pos: k.vec2(x, y),
            radius: 18,
            color: symColor,
            opacity: symOp,
          })
        } else if (i === 2) {
          // Triangle
          k.drawPolygon({
            pts: [k.vec2(x, y - 20), k.vec2(x + 22, y + 18), k.vec2(x - 22, y + 18)],
            color: symColor,
            opacity: symOp,
          })
        } else {
          // Square
          k.drawRect({
            pos: k.vec2(x, y),
            width: 34,
            height: 34,
            radius: 6,
            anchor: 'center',
            color: symColor,
            opacity: symOp,
          })
        }

        // Keycap hint
        k.drawText({
          text: PAD_KEYS[i],
          size: 12,
          font: 'pixel',
          pos: k.vec2(x - size / 2 + 16, y - size / 2 + 16),
          anchor: 'center',
          color: k.rgb(255, 255, 255),
          opacity: 0.72,
        })
      }
    })

    function lightPad(idx: number, playSound = true) {
      padGlow[idx] = 1
      if (playSound) sfx.note(idx)
      spawnRing(k, session, padPos[idx].x, padPos[idx].y, PAD_COLORS[idx], 36, 78, 0.28, 3)
    }

    function startRound() {
      if (session.phase !== 'playing') return
      userInput = []
      sequence.push(Math.floor(k.rand(0, 4)))
      phase = 'show'
      showIdx = 0
      showTimer = 0.42
      activePad = -1
      emitHud()
    }

    function tapPad(idx: number) {
      if (session.phase !== 'playing' || phase !== 'input') return
      lightPad(idx, true)
      userInput.push(idx)
      const step = userInput.length - 1
      if (userInput[step] !== sequence[step]) {
        sfx.hit()
        screenFlash(k, session, pal.danger, 0.32, 12, 0.32)
        phase = 'wait'
        session.after(0.28, () => {
          session.lose(score, { bonusStat: `${t('roundShort')} ${sequence.length}` })
        })
        return
      }
      if (userInput.length === sequence.length) {
        score++
        remaining = Math.min(MAX_TIME, remaining + 4)
        phase = 'wait'
        spawnParticles(k, session, W / 2, oy + size / 2, pal.accentRgb, 16, 220, 260, 7)
        popupText(k, session, W / 2, oy - size / 2 - 14, '+4s', [52, 211, 153], 20, 36)
        sfx.levelUp()
        emitHud()
        session.after(0.55, startRound)
      } else {
        emitHud()
      }
    }

    // Gentle idle animation during 'ready'
    let idleT = 0
    session.onTick((dt) => {
      for (let i = 0; i < 4; i++) {
        padGlow[i] = Math.max(0, padGlow[i] - dt * 3.4)
      }
      if (session.phase === 'ready') {
        idleT += dt
        if (idleT > 0.65) {
          idleT = 0
          padGlow[Math.floor(k.rand(0, 4))] = 0.75
        }
      }
    })

    session.onUpdate((dt) => {
      if (!started) {
        started = true
        session.after(0.25, startRound)
      }

      // Only drain timer during active player input — never punish watching playback!
      if (phase === 'input') {
        remaining -= dt
        if (remaining <= 0) {
          remaining = 0
          emitHud()
          session.lose(score, { bonusStat: `${t('roundShort')} ${sequence.length}` })
          return
        }
      }

      if (phase === 'show') {
        showTimer -= dt
        if (showTimer <= 0) {
          if (showIdx >= sequence.length) {
            phase = 'input'
            activePad = -1
            emitHud()
            return
          }
          activePad = sequence[showIdx]
          lightPad(activePad, true)
          showIdx++
          showTimer = Math.max(0.32, 0.62 - score * 0.025)
          emitHud()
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
      if (session.phase !== 'playing' || phase !== 'input') return
      const half = size / 2 + 6
      for (let i = 0; i < 4; i++) {
        if (Math.abs(p.x - padPos[i].x) <= half && Math.abs(p.y - padPos[i].y) <= half) {
          tapPad(i)
          return
        }
      }
    })
    input.onKey((key) => {
      if (session.phase !== 'playing') return
      const map: Record<string, number> = {
        '1': 0, '2': 1, '3': 2, '4': 3,
        q: 0, w: 1, a: 2, s: 3,
      }
      if (key in map) tapPad(map[key])
    })

    session.onCleanup(() => {
      input.cancel()
      k.destroyAll(TAG)
    })

    emitHud()
  },
}

/**
 * Lightweight zero-dependency Web Audio procedural arcade synthesizer.
 * Works 100% offline with persisted mute & haptics toggles.
 */

const MUTE_KEY = 'ng_muted'
const listeners = new Set<() => void>()

let ctx: AudioContext | null = null
let muted = false

try {
  muted = localStorage.getItem(MUTE_KEY) === '1'
} catch {
  /* ignore */
}

function getCtx(): AudioContext | null {
  if (muted) return null
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    try {
      ctx = new AC()
    } catch {
      return null
    }
  }
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {})
  }
  return ctx
}

export function unlockAudio() {
  getCtx()
}

export function isMuted(): boolean {
  return muted
}

export function setMuted(next: boolean) {
  muted = next
  try {
    localStorage.setItem(MUTE_KEY, next ? '1' : '0')
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn())
}

export function toggleMuted(): boolean {
  setMuted(!muted)
  if (!muted) sfx.ui()
  return muted
}

export function subscribeMuted(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function haptic(ms = 12) {
  if (muted) return
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(ms)
    }
  } catch {
    /* ignore */
  }
}

function tone(
  freq: number,
  endFreq: number,
  duration: number,
  type: OscillatorType = 'square',
  gainPeak = 0.08,
  delay = 0,
) {
  const c = getCtx()
  if (!c) return
  const now = c.currentTime + delay
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, now)
  if (endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration)
  }
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(gain)
  gain.connect(c.destination)
  osc.start(now)
  osc.stop(now + duration + 0.02)
}

function noiseBurst(duration = 0.08, gainPeak = 0.06, filterFreq = 1800) {
  const c = getCtx()
  if (!c) return
  const bufferSize = Math.max(1, Math.floor(c.sampleRate * duration))
  const buffer = c.createBuffer(1, bufferSize, c.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1

  const src = c.createBufferSource()
  src.buffer = buffer
  const filter = c.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = filterFreq
  const gain = c.createGain()
  const now = c.currentTime
  gain.gain.setValueAtTime(gainPeak, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(c.destination)
  src.start(now)
  src.stop(now + duration + 0.02)
}

const PENTATONIC = [329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0]
const MEMORY_NOTES = [293.66, 392.0, 493.88, 587.33] // D4, G4, B4, D5 (bright major!)

export const sfx = {
  ui() {
    tone(520, 680, 0.055, 'triangle', 0.055)
  },
  start() {
    tone(330, 330, 0.07, 'square', 0.06, 0)
    tone(440, 440, 0.07, 'square', 0.06, 0.07)
    tone(660, 660, 0.14, 'square', 0.07, 0.14)
  },
  tap() {
    tone(580, 420, 0.05, 'triangle', 0.06)
  },
  score(combo = 1) {
    const f = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, combo - 1))]
    tone(f, f * 1.25, 0.09, 'triangle', 0.08)
    haptic(8)
  },
  bonus() {
    tone(587, 880, 0.09, 'triangle', 0.08, 0)
    tone(880, 1175, 0.14, 'triangle', 0.08, 0.07)
    haptic(16)
  },
  perfect(combo = 1) {
    const base = 523.25 * Math.pow(1.06, Math.min(combo, 10))
    tone(base, base, 0.08, 'triangle', 0.09, 0)
    tone(base * 1.5, base * 1.5, 0.16, 'triangle', 0.09, 0.06)
    haptic(18)
  },
  jump() {
    tone(220, 520, 0.11, 'square', 0.05)
    haptic(8)
  },
  flap() {
    tone(260, 440, 0.075, 'triangle', 0.06)
    haptic(6)
  },
  slice() {
    noiseBurst(0.07, 0.08, 2800)
    tone(900, 320, 0.07, 'sawtooth', 0.035)
    haptic(10)
  },
  fire() {
    noiseBurst(0.09, 0.07, 900)
    tone(280, 90, 0.16, 'sawtooth', 0.065)
    haptic(14)
  },
  note(idx: number) {
    const f = MEMORY_NOTES[idx % MEMORY_NOTES.length]
    tone(f, f, 0.22, 'triangle', 0.1)
    haptic(10)
  },
  miss() {
    tone(240, 150, 0.14, 'sawtooth', 0.055)
    haptic(20)
  },
  hit() {
    noiseBurst(0.11, 0.09, 600)
    tone(160, 62, 0.18, 'sawtooth', 0.08)
    haptic(35)
  },
  levelUp() {
    tone(523.25, 523.25, 0.07, 'square', 0.05, 0)
    tone(659.25, 659.25, 0.07, 'square', 0.05, 0.07)
    tone(783.99, 783.99, 0.07, 'square', 0.05, 0.14)
    tone(1046.5, 1046.5, 0.18, 'square', 0.06, 0.21)
  },
  gameOver() {
    tone(330, 290, 0.12, 'sawtooth', 0.06, 0)
    tone(262, 220, 0.12, 'sawtooth', 0.06, 0.11)
    tone(196, 120, 0.3, 'sawtooth', 0.07, 0.22)
    haptic(50)
  },
  newRecord() {
    tone(523.25, 523.25, 0.09, 'triangle', 0.08, 0)
    tone(659.25, 659.25, 0.09, 'triangle', 0.08, 0.09)
    tone(783.99, 783.99, 0.09, 'triangle', 0.08, 0.18)
    tone(1046.5, 1046.5, 0.28, 'triangle', 0.09, 0.27)
  },
}

import kaplay from 'kaplay'
import type { KaplayCtx } from '../types'
import { PLAY_H, PLAY_W } from '../games/catalog'

let instance: KaplayCtx | null = null
let fontLoaded = false

export function getKaplay(canvas: HTMLCanvasElement): KaplayCtx {
  if (!instance) {
    instance = kaplay({
      canvas,
      width: PLAY_W,
      height: PLAY_H,
      letterbox: true,
      global: false,
      crisp: true,
      background: [12, 11, 10],
    })
  }
  if (!fontLoaded) {
    fontLoaded = true
    try {
      void instance.loadFont('pixel', '/fonts/PressStart2P-Regular.ttf')
    } catch {
      /* fallback font used */
    }
  }
  return instance
}

export function getKaplayInstance(): KaplayCtx | null {
  return instance
}

import type { KaplayCtx } from '../types'
import { GAME_CATALOG } from './catalog'

const loadedSprites = new Set<string>()

/**
 * Loads pre-cropped, transparent, optimized pixel sprites directly into Kaplay.
 * Zero runtime magenta-key pixel loops!
 */
export async function loadGameSprites(k: KaplayCtx, gameId: string): Promise<void> {
  const names = GAME_CATALOG[gameId]?.sprites ?? []
  await Promise.all(
    names.map(async (name) => {
      if (loadedSprites.has(name)) return
      try {
        await k.loadSprite(name, `/assets/v2/sprites/${name}.png`)
        loadedSprites.add(name)
      } catch (err) {
        console.warn(`[assets] failed to load sprite "${name}"`, err)
      }
    }),
  )
}

export function clearSpriteCache() {
  loadedSprites.clear()
}

import { getKaplayInstance } from './kaplay'
import { loadGame } from '../games/registry'

const loaded = new Set<string>()

export async function preloadGame(id: string): Promise<void> {
  if (loaded.has(id)) return
  const k = getKaplayInstance()
  if (!k) return // Do NOT mark as loaded if Kaplay canvas isn't ready yet!
  loaded.add(id)
  try {
    const def = await loadGame(id)
    await def.preload(k)
  } catch {
    loaded.delete(id)
  }
}

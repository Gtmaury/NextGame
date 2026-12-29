const KEY_PREFIX = 'ng_highscore_'
const PLAYS_PREFIX = 'ng_plays_'

export function getHighScore(id: string): number {
  try {
    const raw = localStorage.getItem(KEY_PREFIX + id)
    if (raw === null) return 0
    const n = parseInt(raw, 10)
    return Number.isFinite(n) ? n : 0
  } catch {
    return 0
  }
}

export function getPlayCount(id: string): number {
  try {
    const raw = localStorage.getItem(PLAYS_PREFIX + id)
    const n = raw ? parseInt(raw, 10) : 0
    return Number.isFinite(n) ? n : 0
  } catch {
    return 0
  }
}

export function recordPlay(id: string): void {
  try {
    localStorage.setItem(PLAYS_PREFIX + id, String(getPlayCount(id) + 1))
  } catch {
    /* ignore */
  }
}

export function submitHighScore(
  id: string,
  score: number,
): { highScore: number; isRecord: boolean; prev: number } {
  const prev = getHighScore(id)
  if (score > prev) {
    try {
      localStorage.setItem(KEY_PREFIX + id, String(score))
    } catch {
      /* ignore */
    }
    return { highScore: score, isRecord: true, prev }
  }
  return { highScore: prev, isRecord: false, prev }
}

export function getTotalScore(ids: string[]): number {
  return ids.reduce((sum, id) => sum + getHighScore(id), 0)
}

export function resetAllScores(ids: string[]): void {
  try {
    for (const id of ids) {
      localStorage.removeItem(KEY_PREFIX + id)
      localStorage.removeItem(PLAYS_PREFIX + id)
    }
  } catch {
    /* ignore */
  }
}

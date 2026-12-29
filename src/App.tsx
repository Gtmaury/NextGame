import { useEffect, useRef, useState } from 'react'
import Feed from './components/Feed'
import GamePlayer from './components/GamePlayer'
import { applyAccent } from './games/catalog'
import { unlockAudio } from './runtime/audio'

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const appRef = useRef<HTMLDivElement>(null)
  const [playingId, setPlayingId] = useState<string | null>(null)

  useEffect(() => {
    applyAccent(appRef.current, playingId)
  }, [playingId])

  useEffect(() => {
    const unlock = () => unlockAudio()
    window.addEventListener('pointerdown', unlock, { once: true, capture: true })
    window.addEventListener('keydown', unlock, { once: true, capture: true })
    return () => {
      window.removeEventListener('pointerdown', unlock, true)
      window.removeEventListener('keydown', unlock, true)
    }
  }, [])

  return (
    <div ref={appRef} className={'app' + (playingId ? ' app--playing' : '')}>
      <div className="arcade-stage" aria-hidden={!playingId}>
        <div className="arcade-canvas-shell">
          <canvas ref={canvasRef} />
        </div>
      </div>
      <Feed playingId={playingId} onEnter={setPlayingId} />
      {playingId && (
        <GamePlayer
          key={playingId}
          gameId={playingId}
          canvasRef={canvasRef}
          onExit={() => setPlayingId(null)}
        />
      )}
    </div>
  )
}

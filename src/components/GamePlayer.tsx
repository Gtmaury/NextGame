import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { getCatalogEntry, getMedal } from '../games/catalog'
import { loadGame } from '../games/registry'
import { useLocale } from '../hooks/useLocale'
import { gameHint, gameTagline, gameTitle, t } from '../i18n'
import { isMuted, sfx, subscribeMuted, toggleMuted } from '../runtime/audio'
import { getHighScore, recordPlay, submitHighScore } from '../runtime/highscore'
import { getKaplay } from '../runtime/kaplay'
import { createGameSession } from '../runtime/session'
import type { GamePhase, GameSession, HudSnapshot } from '../types'
import {
  CloseIcon,
  HeartIcon,
  MedalIcon,
  PauseIcon,
  PlayIcon,
  RestartIcon,
  SoundIcon,
  TrophyIcon,
} from './Icon'
import GameThumb from './GameThumb'

interface Props {
  gameId: string
  canvasRef: RefObject<HTMLCanvasElement>
  onExit: () => void
}

function useMuted() {
  const [m, setM] = useState(isMuted)
  useEffect(() => subscribeMuted(() => setM(isMuted())), [])
  return m
}

function controlBadges(controls: string[]): string[] {
  return controls.map((c) => {
    switch (c) {
      case 'drag':
        return 'DRAG'
      case 'arrows':
        return '← →'
      case 'space':
        return 'SPACE'
      case 'hold':
        return 'HOLD'
      default:
        return 'TAP'
    }
  })
}

export default function GamePlayer({ gameId, canvasRef, onExit }: Props) {
  useLocale()
  const muted = useMuted()
  const entry = getCatalogEntry(gameId)
  const sessionRef = useRef<GameSession | null>(null)
  const overGuardRef = useRef(0)

  const [runId, setRunId] = useState(0)
  const [phase, setPhase] = useState<GamePhase>('ready')
  const [hud, setHud] = useState<HudSnapshot>({
    score: 0,
    lives: entry.lifeModel === 'lives' ? entry.initialLives : undefined,
    maxLives: entry.lifeModel === 'lives' ? entry.initialLives : undefined,
    time: entry.startTime,
    maxTime: entry.startTime,
    level: 1,
  })
  const [finalScore, setFinalScore] = useState(0)
  const [highScore, setHighScore] = useState(() => getHighScore(gameId))
  const [isRecord, setIsRecord] = useState(false)
  const [maxCombo, setMaxCombo] = useState<number | undefined>(undefined)
  const [bonusStat, setBonusStat] = useState<string | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    let session: GameSession | null = null

    async function start() {
      const canvas = canvasRef.current
      if (!canvas) return
      canvas.tabIndex = 0
      canvas.setAttribute('aria-label', gameTitle(gameId))
      canvas.focus({ preventScroll: true })

      const k = getKaplay(canvas)
      const def = await loadGame(gameId)
      if (cancelled) return

      try {
        await def.preload(k)
      } catch (err) {
        console.warn('[GamePlayer] sprite preload error', err)
      }
      if (cancelled) return

      session = createGameSession(k, def.id, {
        onPhase: (next) => {
          if (cancelled) return
          setPhase(next)
          if (next === 'over') overGuardRef.current = Date.now()
        },
        onHud: (next) => {
          if (!cancelled) setHud(next)
        },
        onLose: (score, extra) => {
          if (cancelled) return
          const res = submitHighScore(gameId, score)
          setFinalScore(score)
          setHighScore(res.highScore)
          setIsRecord(res.isRecord)
          setMaxCombo(extra?.maxCombo)
          setBonusStat(extra?.bonusStat)
          if (res.isRecord && score > 0) sfx.newRecord()
          else sfx.gameOver()
        },
      })
      sessionRef.current = session
      recordPlay(gameId)
      def.mount(k, session)
    }

    start()

    return () => {
      cancelled = true
      if (session) session.destroy()
      sessionRef.current = null
    }
  }, [gameId, runId, canvasRef])

  // Auto-pause on tab blur / visibility hidden
  useEffect(() => {
    const onVis = () => {
      if (document.hidden && sessionRef.current?.phase === 'playing') {
        sessionRef.current.setPaused(true)
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const startGame = useCallback(() => {
    sessionRef.current?.start()
  }, [])

  const togglePause = useCallback(() => {
    const s = sessionRef.current
    if (!s) return
    if (s.phase === 'playing') s.setPaused(true)
    else if (s.phase === 'paused') s.setPaused(false)
  }, [])

  const restart = useCallback(() => {
    sfx.ui()
    setPhase('ready')
    setFinalScore(0)
    setHighScore(getHighScore(gameId))
    setIsRecord(false)
    setMaxCombo(undefined)
    setBonusStat(undefined)
    setHud({
      score: 0,
      lives: entry.lifeModel === 'lives' ? entry.initialLives : undefined,
      maxLives: entry.lifeModel === 'lives' ? entry.initialLives : undefined,
      time: entry.startTime,
      maxTime: entry.startTime,
      level: 1,
    })
    setRunId((r) => r + 1)
  }, [gameId, entry])

  // Keyboard shortcuts for pause / start / quick retry / exit
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return
      const key = e.key.toLowerCase()
      if (key === 'escape') {
        e.preventDefault()
        if (phase === 'playing') togglePause()
        else if (phase === 'paused') togglePause()
        else onExit()
        return
      }
      if (key === 'p' && (phase === 'playing' || phase === 'paused')) {
        e.preventDefault()
        togglePause()
        return
      }
      if ((key === ' ' || key === 'enter') && phase === 'ready') {
        e.preventDefault()
        startGame()
        return
      }
      if (
        (key === ' ' || key === 'enter' || key === 'r') &&
        phase === 'over' &&
        Date.now() - overGuardRef.current > 420
      ) {
        e.preventDefault()
        restart()
      }
      if (key === 'm') {
        toggleMuted()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, togglePause, onExit, startGame, restart])

  const timePct =
    hud.time != null && hud.maxTime ? Math.max(0, Math.min(1, hud.time / hud.maxTime)) : null
  const urgent = hud.time != null && hud.time <= 3.5 && phase === 'playing'
  const medal = getMedal(gameId, finalScore)
  const badges = controlBadges(entry.controls)
  const [bronze, silver, gold] = entry.medals

  return (
    <div className="game-player">
      {/* Desktop widescreen arcade side rails */}
      <aside className="cabinet-rail cabinet-rail--left" aria-hidden="false">
        <div className="rail-card">
          <GameThumb id={gameId} src={entry.thumbnail} title={gameTitle(gameId)} size="saved" />
          <div className="rail-title-wrap">
            <h2 className="rail-title">{gameTitle(gameId)}</h2>
            <p className="rail-tagline">{gameTagline(gameId)}</p>
          </div>
        </div>
        <div className="rail-card rail-stats">
          <div className="rail-stat">
            <span>{t('best')}</span>
            <strong>{highScore}</strong>
          </div>
          <div className="rail-stat">
            <span>{t('medalBronze')} / {t('medalSilver')} / {t('medalGold')}</span>
            <strong className="medal-targets">
              <span>{bronze}</span>·<span>{silver}</span>·<span>{gold}</span>
            </strong>
          </div>
        </div>
      </aside>

      <aside className="cabinet-rail cabinet-rail--right" aria-hidden="false">
        <div className="rail-card">
          <span className="rail-label">{t('controls')}</span>
          <div className="keycap-row">
            {badges.map((b) => (
              <kbd key={b} className="keycap">{b}</kbd>
            ))}
          </div>
          <p className="rail-hint">{gameHint(gameId)}</p>
        </div>
        <div className="rail-card rail-actions">
          <button type="button" className="rail-btn" onClick={togglePause} disabled={phase === 'ready' || phase === 'over'}>
            {phase === 'paused' ? <PlayIcon size={15} /> : <PauseIcon size={15} />}
            <span>{phase === 'paused' ? t('resume') : t('pause')}</span>
          </button>
          <button type="button" className="rail-btn" onClick={toggleMuted}>
            <SoundIcon muted={muted} size={15} />
            <span>{muted ? t('unmute') : t('mute')}</span>
          </button>
          <button type="button" className="rail-btn rail-btn--ghost" onClick={onExit}>
            <CloseIcon size={15} />
            <span>{t('exit')}</span>
          </button>
        </div>
      </aside>

      {/* Playfield DOM Frame (tracks centered portrait canvas) */}
      <div className="playfield-chrome">
        {/* Top safe HUD bar (strictly above PLAY_TOP=72) */}
        <header className="game-hud">
          <div className="hud-left">
            {hud.lives != null && hud.maxLives != null ? (
              <div className="hud-lives" aria-label={`${hud.lives} lives`}>
                {Array.from({ length: hud.maxLives }).map((_, i) => (
                  <span key={i} className={'hud-heart' + (i < hud.lives! ? ' on' : '')}>
                    <HeartIcon filled={i < hud.lives!} size={16} />
                  </span>
                ))}
              </div>
            ) : hud.time != null ? (
              <div className={'hud-time' + (urgent ? ' urgent' : '')}>
                <span className="hud-time-val">{Math.max(0, hud.time).toFixed(1)}s</span>
                {timePct != null && (
                  <div className="hud-time-track">
                    <div className="hud-time-fill" style={{ width: `${timePct * 100}%` }} />
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <div className="hud-center">
            <div className="hud-score-wrap">
              <span className="hud-score">{hud.score}</span>
              {hud.combo != null && hud.combo >= 2 && (
                <span className="hud-combo">x{hud.combo}</span>
              )}
            </div>
            <div className="hud-meta-row">
              {hud.level != null && (
                <span className="hud-level">{t('levelShort')} {hud.level}</span>
              )}
              {hud.statusBadge && (
                <span className={`hud-status hud-status--${hud.statusTone ?? 'accent'}`}>
                  {hud.statusBadge}
                </span>
              )}
            </div>
          </div>

          <div className="hud-right">
            <button
              type="button"
              className="hud-btn"
              onClick={toggleMuted}
              aria-label={muted ? t('unmute') : t('mute')}
            >
              <SoundIcon muted={muted} size={16} />
            </button>
            <button
              type="button"
              className="hud-btn"
              onClick={togglePause}
              disabled={phase === 'ready' || phase === 'over'}
              aria-label={phase === 'paused' ? t('resume') : t('pause')}
            >
              {phase === 'paused' ? <PlayIcon size={15} /> : <PauseIcon size={15} />}
            </button>
            <button
              type="button"
              className="hud-btn hud-btn--close"
              onClick={onExit}
              aria-label={t('close')}
            >
              <CloseIcon size={16} />
            </button>
          </div>
        </header>

        {/* Ready Overlay (shows animated idle game underneath!) */}
        {phase === 'ready' && (
          <div className="ready-overlay" onClick={startGame} role="button" tabIndex={0}>
            <div className="ready-card" onClick={(e) => { e.stopPropagation(); startGame() }}>
              <GameThumb id={gameId} src={entry.thumbnail} title={gameTitle(gameId)} size="saved" />
              <h2>{gameTitle(gameId)}</h2>
              <p className="ready-tagline">{gameHint(gameId)}</p>
              <div className="keycap-row">
                {badges.map((b) => (
                  <kbd key={b} className="keycap">{b}</kbd>
                ))}
              </div>
              <button type="button" className="cta-primary ready-play" onClick={(e) => { e.stopPropagation(); startGame() }}>
                <PlayIcon size={16} />
                <span>{t('play')}</span>
              </button>
              <span className="ready-hint">{t('tapToStart')}</span>
            </div>
          </div>
        )}

        {/* Pause Overlay */}
        {phase === 'paused' && (
          <div className="overlay pause-overlay">
            <div className="overlay-panel">
              <h2>{t('pausedTitle')}</h2>
              <p className="overlay-sub">{gameTitle(gameId)}</p>
              <div className="overlay-actions">
                <button type="button" className="cta-primary" onClick={togglePause}>
                  <PlayIcon size={16} />
                  <span>{t('resume')}</span>
                </button>
                <button type="button" className="cta-secondary" onClick={restart}>
                  <RestartIcon size={15} />
                  <span>{t('restart')}</span>
                </button>
                <button type="button" className="cta-ghost" onClick={onExit}>
                  {t('exit')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {phase === 'over' && (
          <div className="overlay">
            <div className={'overlay-panel' + (isRecord && finalScore > 0 ? ' is-record' : '')}>
              {isRecord && finalScore > 0 && (
                <div className="record-banner">
                  <TrophyIcon size={15} />
                  <span>{t('newRecord')}</span>
                </div>
              )}
              <h2>{t('youLost')}</h2>
              <div className="over-score-hero">
                <span className="over-score-num">{finalScore}</span>
                {medal !== 'none' && <MedalIcon tier={medal} size={32} />}
              </div>
              <div className="overlay-stats">
                <div className="overlay-stat">
                  <span className="overlay-stat-label">{t('highScore')}</span>
                  <span className="overlay-stat-value">{highScore}</span>
                </div>
                {maxCombo != null && maxCombo >= 2 && (
                  <div className="overlay-stat">
                    <span className="overlay-stat-label">{t('maxCombo')}</span>
                    <span className="overlay-stat-value">x{maxCombo}</span>
                  </div>
                )}
                {bonusStat && (
                  <div className="overlay-stat">
                    <span className="overlay-stat-label">{gameTitle(gameId)}</span>
                    <span className="overlay-stat-value">{bonusStat}</span>
                  </div>
                )}
              </div>
              <div className="overlay-actions">
                <button type="button" className="cta-primary" onClick={restart}>
                  <RestartIcon size={16} />
                  <span>{t('playAgain')}</span>
                </button>
                <button type="button" className="cta-secondary" onClick={onExit}>
                  {t('exit')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

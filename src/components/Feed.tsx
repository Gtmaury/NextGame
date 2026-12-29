import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import {
  applyAccent,
  GAME_CATALOG,
  gameIds,
  getCatalogEntry,
  getMedal,
  shuffle,
} from '../games/catalog'
import { useLocale } from '../hooks/useLocale'
import { categoryLabel, gameHint, gameTagline, gameTitle, setLocale, t } from '../i18n'
import { isMuted, sfx, subscribeMuted, toggleMuted } from '../runtime/audio'
import { getHighScore, getTotalScore, resetAllScores } from '../runtime/highscore'
import { preloadGame } from '../runtime/preload'
import { getSaved, isSaved, toggleSaved } from '../runtime/saved'
import type { GameCategory } from '../types'
import GameThumb from './GameThumb'
import {
  BrandMark,
  HeartIcon,
  MedalIcon,
  PlayIcon,
  ShuffleIcon,
  SoundIcon,
  TrophyIcon,
} from './Icon'

const DESKTOP_MQ = '(min-width: 900px)'
const BINANCE_EMAIL = 'gtmauan@gmail.com'

type FilterKey = 'all' | 'fav' | GameCategory
const FILTERS: FilterKey[] = ['all', 'fav', 'reflex', 'action', 'timing', 'memory', 'precision']

function useIsDesktop() {
  const [desktop, setDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(DESKTOP_MQ).matches,
  )
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_MQ)
    const onChange = () => setDesktop(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return desktop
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

function HeartToggle({
  saved,
  onToggle,
  compact = false,
}: {
  saved: boolean
  onToggle: () => void
  compact?: boolean
}) {
  return (
    <button
      type="button"
      className={'heart-btn' + (saved ? ' on' : '') + (compact ? ' heart-btn--sm' : '')}
      aria-label={saved ? t('saved') : t('save')}
      aria-pressed={saved}
      onClick={(e) => {
        e.stopPropagation()
        sfx.ui()
        onToggle()
      }}
    >
      <HeartIcon filled={saved} size={compact ? 16 : 19} />
    </button>
  )
}

function DonatePopover() {
  useLocale()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: Event) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDoc)
    return () => document.removeEventListener('pointerdown', onDoc)
  }, [open])

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(BINANCE_EMAIL)
      sfx.bonus()
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="donate-wrap" ref={wrapRef}>
      <button
        type="button"
        className={'icon-pill' + (open ? ' on' : '')}
        aria-expanded={open}
        onClick={() => {
          sfx.ui()
          setOpen((v) => !v)
        }}
      >
        {t('donate')}
      </button>
      {open && (
        <div className="donate-pop" role="dialog" aria-label={t('donateTitle')}>
          <div className="donate-head">{t('donateTitle')}</div>
          <p className="donate-line">Binance: {BINANCE_EMAIL}</p>
          <button type="button" className="cta-primary donate-copy" onClick={copyEmail}>
            {copied ? t('donateCopied') : t('donateCopy')}
          </button>
        </div>
      )}
    </div>
  )
}

interface Props {
  playingId: string | null
  onEnter: (id: string) => void
}

export default function Feed({ playingId, onEnter }: Props) {
  const [tab, setTab] = useState<'feed' | 'saved' | 'scores'>('feed')
  const [accentId, setAccentId] = useState(gameIds[0] ?? 'jump')
  const [savedVersion, setSavedVersion] = useState(0)
  const screenRef = useRef<HTMLDivElement>(null)
  const desktop = useIsDesktop()
  const locale = useLocale()
  const muted = useMuted()

  useEffect(() => {
    if (playingId) return
    applyAccent(screenRef.current, accentId)
  }, [accentId, playingId, tab])

  function handleEnter(id: string) {
    sfx.ui()
    onEnter(id)
  }

  function handleToggleSave(id: string) {
    toggleSaved(id)
    setSavedVersion((v) => v + 1)
  }

  return (
    <div className={'feed-screen' + (desktop ? ' feed-screen--desktop' : '')} ref={screenRef}>
      <header className="feed-header">
        <div className="brand">
          <BrandMark size={26} />
          <span className="brand-text">NextGame</span>
        </div>

        <nav className="tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'feed'}
            className={tab === 'feed' ? 'active' : ''}
            onClick={() => { sfx.ui(); setTab('feed') }}
          >
            {t('tabPlay')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'saved'}
            className={tab === 'saved' ? 'active' : ''}
            onClick={() => { sfx.ui(); setTab('saved') }}
          >
            {t('tabSaved')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'scores'}
            className={tab === 'scores' ? 'active' : ''}
            onClick={() => { sfx.ui(); setTab('scores') }}
          >
            {t('tabScores')}
          </button>
        </nav>

        <div className="header-utils">
          <button
            type="button"
            className="util-btn"
            aria-label={muted ? t('unmute') : t('mute')}
            onClick={toggleMuted}
          >
            <SoundIcon muted={muted} size={17} />
          </button>
          <button
            type="button"
            className="util-btn util-btn--lang"
            aria-label={t('langToggle')}
            onClick={() => {
              sfx.ui()
              setLocale(locale === 'en' ? 'es' : 'en')
            }}
          >
            {locale.toUpperCase()}
          </button>
          <DonatePopover />
        </div>
      </header>

      {tab === 'feed' ? (
        desktop ? (
          <GameCatalog
            onEnter={handleEnter}
            onHover={setAccentId}
            savedVersion={savedVersion}
            onToggleSave={handleToggleSave}
          />
        ) : (
          <GameFeed
            onEnter={handleEnter}
            onVisibleId={setAccentId}
            savedVersion={savedVersion}
            onToggleSave={handleToggleSave}
          />
        )
      ) : tab === 'saved' ? (
        <SavedList
          onEnter={handleEnter}
          savedVersion={savedVersion}
          onToggleSave={handleToggleSave}
        />
      ) : (
        <ScoresList onEnter={handleEnter} />
      )}
    </div>
  )
}

function GameFeed({
  onEnter,
  onVisibleId,
  onToggleSave,
}: {
  onEnter: (id: string) => void
  onVisibleId: (id: string) => void
  savedVersion: number
  onToggleSave: (id: string) => void
}) {
  useLocale()
  const [order, setOrder] = useState(() => shuffle(gameIds))
  const [index, setIndex] = useState(0)
  const [dragY, setDragY] = useState(0)
  const [dragging, setDragging] = useState(false)
  const startRef = useRef<{ x: number; y: number } | null>(null)
  const wheelLockRef = useRef(0)

  const len = order.length
  const wrapped = ((index % len) + len) % len
  const visibleId = order[wrapped]
  const prevId = order[(wrapped - 1 + len) % len]
  const nextId = order[(wrapped + 1) % len]

  useEffect(() => {
    onVisibleId(visibleId)
  }, [visibleId, onVisibleId])

  useEffect(() => {
    preloadGame(nextId)
  }, [nextId])

  function step(delta: number) {
    sfx.ui()
    setIndex((i) => i + delta)
  }

  function jumpRandom() {
    sfx.ui()
    setOrder(shuffle(gameIds))
    setIndex(0)
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('button')) return
    startRef.current = { x: e.clientX, y: e.clientY }
    setDragging(true)
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!startRef.current) return
    const dy = e.clientY - startRef.current.y
    setDragY(Math.max(-140, Math.min(140, dy)))
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    if (!startRef.current) return
    const dy = e.clientY - startRef.current.y
    const dx = e.clientX - startRef.current.x
    startRef.current = null
    setDragging(false)
    setDragY(0)
    if (Math.abs(dy) > 54 && Math.abs(dy) > Math.abs(dx)) {
      if (dy < 0) step(1)
      else step(-1)
    }
  }

  const entry = getCatalogEntry(visibleId)
  const title = gameTitle(visibleId)
  const best = getHighScore(visibleId)
  const medal = getMedal(visibleId, best)
  const saved = isSaved(visibleId)
  const badges = controlBadges(entry.controls)

  return (
    <div
      className="game-feed"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={(e) => {
        const now = Date.now()
        if (now - wheelLockRef.current < 300) return
        if (Math.abs(e.deltaY) < 16) return
        wheelLockRef.current = now
        if (e.deltaY > 0) step(1)
        else step(-1)
      }}
    >
      {/* Subtle progress dots on right edge */}
      <div className="feed-dots" aria-hidden="true">
        {order.map((id, i) => (
          <button
            key={id}
            type="button"
            className={'feed-dot' + (i === wrapped ? ' active' : '')}
            onClick={(e) => {
              e.stopPropagation()
              sfx.ui()
              setIndex(i)
            }}
          />
        ))}
      </div>

      {/* Peek previous & next labels for clear swipe affordance */}
      <div className="feed-peek feed-peek--top" aria-hidden="true">
        <span>↑ {gameTitle(prevId)}</span>
      </div>

      <div
        className="game-card-stage"
        style={{
          transform: `translateY(${dragY}px) scale(${dragging ? 0.99 : 1})`,
          transition: dragging ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div
          key={visibleId}
          className="game-card"
          style={{
            background: `radial-gradient(circle at 50% 24%, ${entry.palette.accent}30, transparent 58%)`,
          }}
        >
          <div className="card-panel">
            <div className="card-top-row">
              <span className="cat-chip">{categoryLabel(entry.category)}</span>
              <span className="index-chip">{wrapped + 1} / {len}</span>
            </div>

            <div className="card-art-wrap" onClick={() => onEnter(visibleId)}>
              <GameThumb id={visibleId} src={entry.thumbnail} title={title} size="feed" />
            </div>

            <div className="card-copy">
              <h2>{title}</h2>
              <p className="card-tagline">{gameTagline(visibleId)}</p>
            </div>

            <div className="card-meta-row">
              <div className="keycap-row">
                {badges.map((b) => (
                  <kbd key={b} className="keycap">{b}</kbd>
                ))}
              </div>
              {best > 0 && (
                <div className="record-chip">
                  {medal !== 'none' ? <MedalIcon tier={medal} size={14} /> : <TrophyIcon size={13} />}
                  <span>{best}</span>
                </div>
              )}
            </div>

            <div className="card-actions">
              <HeartToggle saved={saved} onToggle={() => onToggleSave(visibleId)} />
              <button
                type="button"
                className="cta-primary card-play-btn"
                onClick={(e) => {
                  e.stopPropagation()
                  onEnter(visibleId)
                }}
              >
                <PlayIcon size={16} />
                <span>{t('play')}</span>
              </button>
              <button
                type="button"
                className="util-btn shuffle-btn"
                aria-label={t('random')}
                onClick={(e) => {
                  e.stopPropagation()
                  jumpRandom()
                }}
              >
                <ShuffleIcon size={17} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="feed-peek feed-peek--bottom" aria-hidden="true">
        <span>↓ {gameTitle(nextId)} · {t('feedHint')}</span>
      </div>
    </div>
  )
}

function GameCatalog({
  onEnter,
  onHover,
  onToggleSave,
}: {
  onEnter: (id: string) => void
  onHover: (id: string) => void
  savedVersion: number
  onToggleSave: (id: string) => void
}) {
  useLocale()
  const [filter, setFilter] = useState<FilterKey>('all')
  const [order, setOrder] = useState(() => gameIds)

  const visibleIds = useMemo(() => {
    const savedList = getSaved()
    return order.filter((id) => {
      if (filter === 'all') return true
      if (filter === 'fav') return savedList.includes(id)
      return GAME_CATALOG[id]?.category === filter
    })
  }, [order, filter])

  useEffect(() => {
    visibleIds.slice(0, 4).forEach(preloadGame)
  }, [visibleIds])

  const totalScore = getTotalScore(gameIds)

  return (
    <div className="catalog-shell">
      <div className="catalog-toolbar">
        <div className="filter-pills" role="tablist">
          {FILTERS.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              className={'filter-pill' + (filter === key ? ' active' : '')}
              onClick={() => {
                sfx.ui()
                setFilter(key)
              }}
            >
              {categoryLabel(key)}
            </button>
          ))}
        </div>

        <div className="toolbar-meta">
          <span className="summary-chip">
            <TrophyIcon size={14} />
            <strong>{totalScore}</strong>
          </span>
          <button
            type="button"
            className="util-btn"
            aria-label={t('random')}
            title={t('random')}
            onClick={() => {
              sfx.ui()
              setOrder(shuffle(gameIds))
            }}
          >
            <ShuffleIcon size={16} />
          </button>
        </div>
      </div>

      {visibleIds.length === 0 ? (
        <div className="empty">
          <div className="empty-title">{t('emptySavedTitle')}</div>
          <p>{t('emptySavedBody')}</p>
        </div>
      ) : (
        <div className="bento-grid">
          {visibleIds.map((id, i) => {
            const isHero = filter === 'all' && i === 0
            return (
              <BentoCard
                key={id}
                id={id}
                hero={isHero}
                onEnter={onEnter}
                onHover={onHover}
                onToggleSave={() => onToggleSave(id)}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}

function BentoCard({
  id,
  hero,
  onEnter,
  onHover,
  onToggleSave,
}: {
  id: string
  hero: boolean
  onEnter: (id: string) => void
  onHover: (id: string) => void
  onToggleSave: () => void
}) {
  useLocale()
  const entry = getCatalogEntry(id)
  const title = gameTitle(id)
  const best = getHighScore(id)
  const medal = getMedal(id, best)
  const saved = isSaved(id)
  const badges = controlBadges(entry.controls)

  return (
    <article
      className={'bento-card' + (hero ? ' bento-card--hero' : '')}
      tabIndex={0}
      style={{
        ['--tile-accent' as string]: entry.palette.accent,
        ['--tile-ink' as string]: entry.palette.accentInk,
        background: `radial-gradient(circle at ${hero ? '32% 45%' : '50% 28%'}, ${entry.palette.accent}24, transparent 62%), var(--bg-elevated)`,
      }}
      onMouseEnter={() => onHover(id)}
      onClick={() => onEnter(id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onEnter(id)
        }
      }}
    >
      <div className="bento-top">
        <span className="cat-chip cat-chip--tile">{categoryLabel(entry.category)}</span>
        <HeartToggle saved={saved} onToggle={onToggleSave} compact />
      </div>

      <div className="bento-art">
        <GameThumb
          id={id}
          src={entry.thumbnail}
          title={title}
          size={hero ? 'feed' : 'tile'}
        />
      </div>

      <div className="bento-footer">
        <div className="bento-copy">
          <h3>{title}</h3>
          <p>{hero ? gameHint(id) : gameTagline(id)}</p>
          <div className="bento-badges">
            {badges.slice(0, 2).map((b) => (
              <kbd key={b} className="keycap keycap--sm">{b}</kbd>
            ))}
            {best > 0 && (
              <span className="record-pill">
                {medal !== 'none' ? <MedalIcon tier={medal} size={13} /> : <TrophyIcon size={12} />}
                <span>{best}</span>
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          className="bento-play"
          aria-label={`${t('play')} ${title}`}
          onClick={(e) => {
            e.stopPropagation()
            onEnter(id)
          }}
        >
          <PlayIcon size={hero ? 17 : 15} />
          {hero && <span>{t('play')}</span>}
        </button>
      </div>
    </article>
  )
}

function SavedList({
  onEnter,
  onToggleSave,
}: {
  onEnter: (id: string) => void
  savedVersion: number
  onToggleSave: (id: string) => void
}) {
  useLocale()
  const ids = getSaved().filter((id) => GAME_CATALOG[id])

  if (ids.length === 0) {
    return (
      <div className="empty">
        <div className="empty-title">{t('emptySavedTitle')}</div>
        <p>{t('emptySavedBody')}</p>
      </div>
    )
  }

  return (
    <div className="list-scroll">
      <div className="saved-grid">
        {ids.map((id) => {
          const entry = getCatalogEntry(id)
          const best = getHighScore(id)
          const medal = getMedal(id, best)
          return (
            <div
              key={id}
              className="list-row"
              style={{ borderLeftColor: entry.palette.accent }}
              onClick={() => onEnter(id)}
            >
              <GameThumb id={id} src={entry.thumbnail} title={gameTitle(id)} size="saved" />
              <div className="list-row-copy">
                <span className="list-row-title">{gameTitle(id)}</span>
                <span className="list-row-sub">
                  {best > 0 ? (
                    <>
                      {medal !== 'none' && <MedalIcon tier={medal} size={13} />}
                      <span>{t('best')}: {best}</span>
                    </>
                  ) : (
                    gameTagline(id)
                  )}
                </span>
              </div>
              <button
                type="button"
                className="bento-play bento-play--sm"
                style={{ ['--tile-accent' as string]: entry.palette.accent, ['--tile-ink' as string]: entry.palette.accentInk }}
                onClick={(e) => {
                  e.stopPropagation()
                  onEnter(id)
                }}
              >
                <PlayIcon size={14} />
              </button>
              <button
                type="button"
                className="row-remove"
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleSave(id)
                }}
              >
                {t('remove')}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ScoresList({ onEnter }: { onEnter: (id: string) => void }) {
  useLocale()
  const [confirmReset, setConfirmReset] = useState(false)
  const [, setTick] = useState(0)

  const rows = gameIds
    .map((id) => {
      const entry = getCatalogEntry(id)
      const score = getHighScore(id)
      const medal = getMedal(id, score)
      const goldTarget = entry.medals[2]
      const pct = Math.min(100, Math.round((score / goldTarget) * 100))
      return { id, entry, score, medal, goldTarget, pct }
    })
    .sort((a, b) => b.score - a.score)

  const totalScore = rows.reduce((s, r) => s + r.score, 0)
  const goldCount = rows.filter((r) => r.medal === 'gold').length
  const anyPlayed = rows.some((r) => r.score > 0)

  function handleReset() {
    if (!confirmReset) {
      setConfirmReset(true)
      window.setTimeout(() => setConfirmReset(false), 3000)
      return
    }
    resetAllScores(gameIds)
    setConfirmReset(false)
    setTick((v) => v + 1)
  }

  if (!anyPlayed) {
    return (
      <div className="empty">
        <div className="empty-title">{t('emptyScoresTitle')}</div>
        <p>{t('emptyScoresBody')}</p>
      </div>
    )
  }

  return (
    <div className="list-scroll">
      <div className="scores-summary">
        <div className="scores-stat">
          <span>{t('totalScore')}</span>
          <strong>{totalScore}</strong>
        </div>
        <div className="scores-stat">
          <span>{t('medalGold')}</span>
          <strong>{goldCount} / {rows.length}</strong>
        </div>
        <button type="button" className="reset-btn" onClick={handleReset}>
          {confirmReset ? t('resetConfirm') : t('resetScores')}
        </button>
      </div>

      <div className="scores-grid">
        {rows.map((r, i) => (
          <div
            key={r.id}
            className={'list-row score-row' + (i === 0 && r.score > 0 ? ' is-top' : '')}
            style={{ borderLeftColor: r.entry.palette.accent }}
            onClick={() => onEnter(r.id)}
          >
            <span className="score-pos">{i + 1}</span>
            <GameThumb id={r.id} src={r.entry.thumbnail} title={gameTitle(r.id)} size="saved" />
            <div className="list-row-copy">
              <div className="score-title-row">
                <span className="list-row-title">{gameTitle(r.id)}</span>
                <span className="score-val">
                  {r.medal !== 'none' && <MedalIcon tier={r.medal} size={14} />}
                  {r.score > 0 ? r.score : '—'}
                </span>
              </div>
              <div className="medal-bar">
                <div
                  className="medal-bar-fill"
                  style={{ width: `${r.pct}%`, background: r.entry.palette.accent }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

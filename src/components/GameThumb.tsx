import { useState } from 'react'
import { getCatalogEntry } from '../games/catalog'

interface Props {
  id: string
  src: string
  title: string
  size?: 'feed' | 'saved' | 'tile' | 'sm'
}

function initials(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean)
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase()
  return title.slice(0, 2).toUpperCase()
}

export default function GameThumb({ id, src, title, size = 'feed' }: Props) {
  const [failed, setFailed] = useState(false)
  const entry = getCatalogEntry(id)

  if (failed) {
    return (
      <div
        className={`thumb-fallback thumb-fallback--${size}`}
        style={{ background: entry.palette.accent, color: entry.palette.accentInk }}
        aria-hidden="true"
      >
        {initials(title)}
      </div>
    )
  }

  return (
    <img
      className={`thumb-img thumb-img--${size}`}
      src={src}
      alt=""
      loading="eager"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
    />
  )
}

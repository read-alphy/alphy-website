'use client'

import { useEffect, useRef, useState } from 'react'

const PALETTES = [
  ['#e4e1f7', '#463cc3'],
  ['#463cc3', '#c9c5f3'],
  ['#1a1919', '#8f88e0'],
  ['#e0dcd7', '#5b52cc'],
] as const

const WAVEFORM_CACHE = new Map<string, string>()

// Draw a stable waveform for records with a missing or expired remote thumbnail.
function waveform(seed: string): string {
  const cached = WAVEFORM_CACHE.get(seed)
  if (cached) return cached
  let state = 7
  for (let i = 0; i < seed.length; i++) state = (state * 31 + seed.charCodeAt(i)) >>> 0
  const [background, bar] = PALETTES[state % PALETTES.length]
  let path = ''
  for (let i = 0; i < 40; i++) {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0
    const envelope = 0.35 + 0.65 * Math.sin((Math.PI * (i + 0.5)) / 40)
    const half = Math.round(4 + ((state >>> 16) / 65535) * 58 * envelope)
    path += `M${4 + i * 8} ${90 - half}V${90 + half}`
  }
  const uri =
    'data:image/svg+xml,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><path fill="${background}" d="M0 0h320v180H0z"/><path stroke="${bar}" stroke-width="3" d="${path}"/></svg>`,
    )
  if (WAVEFORM_CACHE.size >= 200) {
    const firstKey = WAVEFORM_CACHE.keys().next().value
    if (firstKey !== undefined) WAVEFORM_CACHE.delete(firstKey)
  }
  WAVEFORM_CACHE.set(seed, uri)
  return uri
}

// YouTube returns a 120 px gray picture for a video that no longer exists.
const isPlaceholder = (img: HTMLImageElement) =>
  img.naturalWidth === 120 && img.src.includes('ytimg.com')

export function Cover({
  src,
  seed,
  className,
  priority = false,
}: {
  src?: string | null
  seed: string
  className?: string
  priority?: boolean
}) {
  const [failed, setFailed] = useState<string>()
  const imgRef = useRef<HTMLImageElement>(null)
  const remote = Boolean(src && failed !== src)

  useEffect(() => {
    const img = imgRef.current
    if (remote && src && img?.complete && (!img.naturalWidth || isPlaceholder(img))) {
      setFailed(src)
    }
  }, [remote, src])

  return (
    <img
      ref={imgRef}
      src={remote && src ? src : waveform(seed)}
      alt=""
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      onError={remote && src ? () => setFailed(src) : undefined}
      onLoad={
        remote && src ? (e) => isPlaceholder(e.currentTarget) && setFailed(src) : undefined
      }
      className={className}
    />
  )
}

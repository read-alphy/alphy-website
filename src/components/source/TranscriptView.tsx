'use client'

import * as React from 'react'
import { ChevronDown, ChevronUp, Loader2, Search, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { type TranscriptSegment } from '@/lib/parse-transcript'
import { cn } from '@/lib/utils'

export type ReadingFontSize = 'sm' | 'md' | 'lg'

export interface TranscriptScrollRequest {
  seconds: number
  nonce: number
}

export interface TranscriptViewProps {
  segments: TranscriptSegment[]
  currentTime: number | null
  fontSize?: ReadingFontSize
  isProcessing?: boolean
  scrollRequest: TranscriptScrollRequest | null
  onSeek: (seconds: number) => void
}

const escapeRe = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function highlight(text: string, query: string): React.ReactNode {
  const parts = text.split(new RegExp(`(${escapeRe(query)})`, 'gi'))
  if (parts.length <= 1) return text
  const lower = query.toLowerCase()
  return parts.map((part, i) =>
    part.toLowerCase() === lower ? (
      <mark key={i} className="rounded-sm bg-primary/20 px-0.5 text-foreground">
        {part}
      </mark>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    ),
  )
}

function findSegment(segments: TranscriptSegment[], target: number): TranscriptSegment | null {
  if (!segments.length) return null
  return (
    segments.find((s) => s.timestamp !== '' && s.startSeconds <= target && target < s.endSeconds) ??
    segments.reduce((best, s) =>
      Math.abs(s.startSeconds - target) < Math.abs(best.startSeconds - target) ? s : best,
    )
  )
}

const FONT_CLASS: Record<ReadingFontSize, string> = {
  sm: 'text-sm leading-relaxed',
  md: 'text-[15.5px] leading-[1.75]',
  lg: 'text-[17px] leading-[1.82]',
}

export function TranscriptView({
  segments,
  currentTime,
  fontSize = 'md',
  isProcessing = false,
  scrollRequest,
  onSeek,
}: TranscriptViewProps) {
  const [query, setQuery] = React.useState('')
  const [cursor, setCursor] = React.useState(-1)
  const flashed = React.useRef<HTMLElement | null>(null)
  const flashTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastNonceRef = React.useRef(-1)

  const trimmed = React.useDeferredValue(query.trim())

  const matchingIndices = React.useMemo(() => {
    if (!trimmed) return [] as number[]
    const re = new RegExp(escapeRe(trimmed), 'i')
    const indices: number[] = []
    for (const seg of segments) {
      if (re.test(seg.text)) indices.push(seg.index)
    }
    return indices
  }, [segments, trimmed])

  React.useEffect(() => setCursor(-1), [matchingIndices])
  React.useEffect(
    () => () => {
      if (flashTimerRef.current !== null) clearTimeout(flashTimerRef.current)
    },
    [],
  )

  const scrollToSegment = React.useCallback((segIndex: number) => {
    const target = document.getElementById(`transcript-seg-${segIndex}`)
    if (!target) return
    target.scrollIntoView({ block: 'center' })
    if (flashTimerRef.current !== null) clearTimeout(flashTimerRef.current)
    flashed.current?.classList.remove('citation-flash')
    flashed.current = target
    target.classList.add('citation-flash')
    flashTimerRef.current = setTimeout(() => {
      target.classList.remove('citation-flash')
      flashed.current = null
      flashTimerRef.current = null
    }, 2000)
  }, [])

  React.useEffect(() => {
    if (!scrollRequest || scrollRequest.nonce === lastNonceRef.current) return
    const target = findSegment(segments, scrollRequest.seconds)
    if (target) {
      lastNonceRef.current = scrollRequest.nonce
      scrollToSegment(target.index)
    }
  }, [scrollRequest, segments, scrollToSegment])

  const jumpMatch = (delta: 1 | -1) => {
    if (!matchingIndices.length) return
    const next =
      cursor < 0 && delta < 0
        ? matchingIndices.length - 1
        : (cursor + delta + matchingIndices.length) % matchingIndices.length
    setCursor(next)
    scrollToSegment(matchingIndices[next])
  }

  // Playback ticks only move the current marker. The text of a long transcript stays mounted.
  React.useEffect(() => {
    if (currentTime === null) return
    const active = segments.find((seg, i) => {
      const upper = segments[i + 1]?.startSeconds ?? seg.endSeconds + 1
      return seg.timestamp && currentTime >= seg.startSeconds && currentTime < upper
    })
    if (!active) return
    const row = document.getElementById(`transcript-seg-${active.index}`)
    row?.setAttribute('aria-current', 'time')
    return () => row?.removeAttribute('aria-current')
  }, [segments, currentTime])

  const matchingSet = React.useMemo(() => new Set(matchingIndices), [matchingIndices])
  const rows = React.useMemo(
    () =>
      segments.map((seg) => (
        <div
          key={seg.index}
          id={`transcript-seg-${seg.index}`}
          data-start={seg.timestamp ? seg.startSeconds : undefined}
          className="transcript-segment group flex scroll-mt-16 flex-col gap-1 rounded-xl px-3 py-3 transition-colors hover:bg-muted/50 aria-[current=time]:bg-accent sm:flex-row sm:items-baseline sm:gap-4"
        >
          {seg.timestamp && (
            <button
              type="button"
              onClick={() => onSeek(seg.startSeconds)}
              aria-label={`Jump to ${seg.timestamp}`}
              className="w-fit shrink-0 rounded-md px-2 py-1.5 font-mono text-xs tabular-nums text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-aria-[current=time]:bg-primary group-aria-[current=time]:text-primary-foreground"
            >
              {seg.timestamp}
            </button>
          )}
          <p className={cn('min-w-0 flex-1 text-foreground/95', FONT_CLASS[fontSize])}>
            {matchingSet.has(seg.index) ? highlight(seg.text, trimmed) : seg.text}
          </p>
        </div>
      )),
    [segments, matchingSet, fontSize, onSeek, trimmed],
  )

  if (!segments.length) {
    return (
      <section aria-label="Transcript" className="py-10">
        <div className="rounded-xl border border-border bg-card/50 p-6 text-center">
          {isProcessing ? (
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
              <p className="text-sm font-medium text-foreground">Transcribing audio…</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No transcript is available for this source.</p>
          )}
        </div>
      </section>
    )
  }

  return (
    <section aria-label="Transcript" className="space-y-4">
      <div className="sticky top-0 z-10 -mx-1 bg-background/95 px-1 py-2 backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[120px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  jumpMatch(e.shiftKey ? -1 : 1)
                } else if (e.key === 'Escape' && query) setQuery('')
              }}
              placeholder="Search transcript…"
              aria-label="Search transcript"
              className="h-10 pl-9 pr-8 text-base [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-0.5 top-1/2 -translate-y-1/2 rounded p-2 text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {trimmed && (
            <div className="flex items-center gap-1.5">
              <span
                className="text-xs font-medium tabular-nums text-muted-foreground"
                aria-live="polite"
              >
                {cursor < 0
                  ? `${matchingIndices.length} ${matchingIndices.length === 1 ? 'result' : 'results'}`
                  : `${cursor + 1} / ${matchingIndices.length}`}
              </span>
              <div className="flex items-center rounded-md border border-border bg-card">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 rounded-r-none"
                  disabled={!matchingIndices.length}
                  onClick={() => jumpMatch(-1)}
                  aria-label="Previous match"
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 rounded-l-none border-l border-border"
                  disabled={!matchingIndices.length}
                  onClick={() => jumpMatch(1)}
                  aria-label="Next match"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-1">{rows}</div>
    </section>
  )
}

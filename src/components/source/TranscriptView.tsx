'use client'

import * as React from 'react'
import { ChevronDown, ChevronUp, Link2, Loader2, MessageSquare, Search, Sparkles, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { parseTimeToSeconds } from '@/lib/format-timestamp'
import { type TranscriptSegment } from '@/lib/parse-transcript'
import { cn } from '@/lib/utils'

export type ReadingFontSize = 'sm' | 'md' | 'lg'

export interface TranscriptScrollRequest {
  seconds: number
  nonce: number
}

export interface TranscriptViewProps {
  segments: TranscriptSegment[]
  getCurrentTime: () => number | null
  subscribeTime: (listener: (seconds: number | null) => void) => () => void
  fontSize?: ReadingFontSize
  isProcessing?: boolean
  scrollRequest: TranscriptScrollRequest | null
  onSeek: (seconds: number) => void
}

function highlight(text: string, lowerText: string, lowerQuery: string): React.ReactNode {
  const qLen = lowerQuery.length
  if (qLen === 0) return text
  const searchIn = lowerText.length === text.length ? lowerText : text.toLowerCase()
  let pos = searchIn.indexOf(lowerQuery)
  if (pos === -1) return text

  const parts: React.ReactNode[] = []
  let last = 0
  let key = 0
  while (pos !== -1) {
    if (pos > last) parts.push(text.slice(last, pos))
    parts.push(
      <mark key={key++} className="rounded-sm bg-primary/20 px-0.5 text-foreground">
        {text.slice(pos, pos + qLen)}
      </mark>,
    )
    last = pos + qLen
    pos = searchIn.indexOf(lowerQuery, last)
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts
}

function findRightmostAtOrBefore(timed: TranscriptSegment[], target: number): number {
  let lo = 0
  let hi = timed.length - 1
  let idx = -1
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1
    if (timed[mid].startSeconds <= target) {
      idx = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  return idx
}

function findActiveSegment(
  timed: TranscriptSegment[],
  target: number,
): TranscriptSegment | null {
  if (!timed.length) return null
  const idx = findRightmostAtOrBefore(timed, target)
  if (idx === -1) return null
  const seg = timed[idx]
  const upper = timed[idx + 1]?.startSeconds ?? seg.endSeconds + 1
  return target < upper ? seg : null
}

function findSegment(
  segments: TranscriptSegment[],
  timed: TranscriptSegment[],
  target: number,
): TranscriptSegment | null {
  if (!segments.length) return null
  if (!timed.length) return segments[0]
  const idx = findRightmostAtOrBefore(timed, target)
  if (idx >= 0 && target < timed[idx].endSeconds) {
    return timed[idx]
  }
  const prev = idx >= 0 ? timed[idx] : null
  const next = idx + 1 < timed.length ? timed[idx + 1] : null
  if (prev && next) {
    return Math.abs(prev.startSeconds - target) <= Math.abs(next.startSeconds - target)
      ? prev
      : next
  }
  return prev ?? next ?? segments[0]
}

const FONT_CLASS: Record<ReadingFontSize, string> = {
  sm: 'text-sm leading-relaxed',
  md: 'text-base leading-relaxed',
  lg: 'text-lg leading-relaxed',
}

interface TranscriptRowProps {
  segment: TranscriptSegment
  lowerText?: string
  highlightQuery: string
}

const TranscriptRow = React.memo(function TranscriptRow({
  segment,
  lowerText,
  highlightQuery,
}: TranscriptRowProps) {
  return (
    <div
      id={`transcript-seg-${segment.index}`}
      data-start={segment.timestamp ? segment.startSeconds : undefined}
      className="transcript-segment group flex scroll-mt-16 flex-col gap-1 -mx-3 rounded-lg px-3 py-3 transition-colors hover:bg-muted/50 aria-[current=time]:bg-secondary sm:flex-row sm:items-baseline sm:gap-4"
    >
      {segment.timestamp && (
        <button
          type="button"
          data-seek={segment.startSeconds}
          aria-label={`Jump to ${segment.timestamp}`}
          className="w-fit shrink-0 rounded-md px-2 py-1.5 text-sm tabular-nums text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-aria-[current=time]:text-primary"
        >
          {segment.timestamp}
        </button>
      )}
      <p className="min-w-0 flex-1 text-foreground/95">
        {highlightQuery ? highlight(segment.text, lowerText ?? segment.text.toLowerCase(), highlightQuery) : segment.text}
      </p>
    </div>
  )
})

const INITIAL_SEGMENT_BATCH = 60
const IDLE_SEGMENT_BATCH = 120

export const TranscriptView = React.memo(function TranscriptView({
  segments,
  getCurrentTime,
  subscribeTime,
  fontSize = 'md',
  isProcessing = false,
  scrollRequest,
  onSeek,
}: TranscriptViewProps) {
  const [query, setQuery] = React.useState('')
  const [cursor, setCursor] = React.useState(-1)
  const [renderedCount, setRenderedCount] = React.useState(() =>
    Math.min(segments.length, INITIAL_SEGMENT_BATCH),
  )
  const flashed = React.useRef<HTMLElement | null>(null)
  const flashTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastNonceRef = React.useRef(-1)
  const activeElRef = React.useRef<HTMLElement | null>(null)
  const activeIdxRef = React.useRef<number | null>(null)
  const pendingScrollIdxRef = React.useRef<number | null>(null)
  const lowerTextsCacheRef = React.useRef<{ segments: TranscriptSegment[]; values: string[] } | null>(
    null,
  )

  const trimmed = React.useDeferredValue(query.trim())
  const lowerQuery = trimmed.toLowerCase()

  const lowerTexts = React.useMemo(() => {
    if (!lowerQuery) return null
    if (lowerTextsCacheRef.current?.segments === segments) {
      return lowerTextsCacheRef.current.values
    }
    const values = segments.map((seg) => seg.text.toLowerCase())
    lowerTextsCacheRef.current = { segments, values }
    return values
  }, [segments, lowerQuery])

  const timedSegments = React.useMemo(
    () => segments.filter((seg) => seg.timestamp !== ''),
    [segments],
  )

  // Reset rendered window if a different transcript loads, and progressively hydrate long transcripts during idle frames.
  React.useEffect(() => {
    setRenderedCount((prev) => {
      if (segments.length <= INITIAL_SEGMENT_BATCH) return segments.length
      return Math.min(Math.max(prev, INITIAL_SEGMENT_BATCH), segments.length)
    })
  }, [segments])

  React.useEffect(() => {
    if (renderedCount >= segments.length) return
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    const advance = () => {
      React.startTransition(() => {
        setRenderedCount((prev) => Math.min(segments.length, prev + IDLE_SEGMENT_BATCH))
      })
    }
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(advance, { timeout: 200 })
      return () => w.cancelIdleCallback?.(id)
    }
    const id = window.setTimeout(advance, 50)
    return () => window.clearTimeout(id)
  }, [renderedCount, segments.length])

  const matchingIndices = React.useMemo(() => {
    if (!lowerQuery || !lowerTexts) return [] as number[]
    const indices: number[] = []
    for (let i = 0; i < segments.length; i++) {
      if (lowerTexts[i].includes(lowerQuery)) {
        indices.push(segments[i].index)
      }
    }
    return indices
  }, [segments, lowerTexts, lowerQuery])

  // Ensure all matching rows are rendered when searching.
  React.useEffect(() => {
    if (lowerQuery && renderedCount < segments.length) {
      setRenderedCount(segments.length)
    }
  }, [lowerQuery, renderedCount, segments.length])

  React.useEffect(() => setCursor(-1), [matchingIndices])
  React.useEffect(
    () => () => {
      if (flashTimerRef.current !== null) clearTimeout(flashTimerRef.current)
    },
    [],
  )

  const scrollToSegment = React.useCallback(
    (segIndex: number) => {
      const target = document.getElementById(`transcript-seg-${segIndex}`)
      if (!target) {
        if (renderedCount < segments.length) {
          pendingScrollIdxRef.current = segIndex
          setRenderedCount(segments.length)
        }
        return
      }
      pendingScrollIdxRef.current = null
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
    },
    [renderedCount, segments.length],
  )

  React.useEffect(() => {
    if (pendingScrollIdxRef.current !== null && renderedCount >= segments.length) {
      const idx = pendingScrollIdxRef.current
      pendingScrollIdxRef.current = null
      scrollToSegment(idx)
    }
  }, [renderedCount, segments.length, scrollToSegment])

  React.useEffect(() => {
    if (!scrollRequest || scrollRequest.nonce === lastNonceRef.current) return
    const target = findSegment(segments, timedSegments, scrollRequest.seconds)
    if (target) {
      lastNonceRef.current = scrollRequest.nonce
      scrollToSegment(target.index)
    }
  }, [scrollRequest, segments, timedSegments, scrollToSegment])

  const jumpMatch = (delta: 1 | -1) => {
    if (!matchingIndices.length) return
    const next =
      cursor < 0 && delta < 0
        ? matchingIndices.length - 1
        : (cursor + delta + matchingIndices.length) % matchingIndices.length
    setCursor(next)
    scrollToSegment(matchingIndices[next])
  }

  // Playback ticks only mutate aria-current="time" directly on DOM when the active segment changes.
  React.useEffect(() => {
    const applyTime = (time: number | null) => {
      const active = time !== null ? findActiveSegment(timedSegments, time) : null
      const nextIdx = active ? active.index : null
      if (nextIdx === activeIdxRef.current) return
      if (activeElRef.current) {
        activeElRef.current.removeAttribute('aria-current')
        activeElRef.current = null
      }
      activeIdxRef.current = nextIdx
      if (nextIdx !== null) {
        const row = document.getElementById(`transcript-seg-${nextIdx}`)
        if (row) {
          row.setAttribute('aria-current', 'time')
          activeElRef.current = row
        }
      }
    }

    applyTime(getCurrentTime())
    const unsubscribe = subscribeTime(applyTime)
    return () => {
      unsubscribe()
      if (activeElRef.current) {
        activeElRef.current.removeAttribute('aria-current')
        activeElRef.current = null
      }
      activeIdxRef.current = null
    }
  }, [timedSegments, getCurrentTime, subscribeTime])

  const handleListClick = React.useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const btn = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-seek]')
      if (!btn) return
      const secs = Number(btn.getAttribute('data-seek'))
      if (Number.isFinite(secs) && secs >= 0) {
        onSeek(secs)
      }
    },
    [onSeek],
  )

  const matchingSet = React.useMemo(() => new Set(matchingIndices), [matchingIndices])

  if (!segments.length) {
    return (
      <section aria-label="Transcript" className="py-10">
        <div className="rounded-xl border border-border bg-card/50 p-6 text-center">
          {isProcessing ? (
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
              <p className="text-sm text-foreground">Transcribing audio…</p>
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
      <div className="sticky top-[var(--reader-top)] z-10 -mx-1 bg-background px-1 py-2.5">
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
                className="text-sm tabular-nums text-muted-foreground"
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

      <div className={cn('space-y-1', FONT_CLASS[fontSize])} onClick={handleListClick}>
        {(renderedCount < segments.length ? segments.slice(0, renderedCount) : segments).map(
          (seg, i) => (
            <TranscriptRow
              key={seg.index}
              segment={seg}
              lowerText={lowerTexts ? lowerTexts[i] : undefined}
              highlightQuery={matchingSet.has(seg.index) ? lowerQuery : ''}
            />
          ),
        )}
      </div>
    </section>
  )
})

export interface TranscriptSelectionMenuProps {
  containerRef: React.RefObject<HTMLElement | null>
  onAskAI: (quote: string, timestampSeconds: number | null) => void
  onCreateWithQuote: (quote: string, timestampSeconds: number | null) => void
  onCopyLink: (quote: string, timestampSeconds: number | null) => void
}

interface SelectionState {
  text: string
  timestampSeconds: number | null
  top: number
  left: number
  below: boolean
}

const MIN_LEN = 12
const HALF_W = 180
const toEl = (n: Node | null) => (n instanceof HTMLElement ? n : (n?.parentElement ?? null))
const findTs = (n: Node | null) =>
  parseTimeToSeconds(toEl(n)?.closest<HTMLElement>('[data-start]')?.getAttribute('data-start'))
const isEditable = (n: Node | null) => {
  const el = toEl(n)
  return Boolean(el && (el.isContentEditable || el.closest('input, textarea')))
}

export function TranscriptSelectionMenu({
  containerRef,
  onAskAI,
  onCreateWithQuote,
  onCopyLink,
}: TranscriptSelectionMenuProps) {
  const [sel, setSel] = React.useState<SelectionState | null>(null)
  const menuRef = React.useRef<HTMLDivElement | null>(null)
  const pointerDownRef = React.useRef(false)

  React.useEffect(() => {
    let rafId: number | null = null
    const clear = () => setSel((prev) => (prev === null ? prev : null))

    const evaluate = () => {
      const container = containerRef.current
      const selection = typeof window !== 'undefined' ? window.getSelection() : null
      if (!container || !selection || selection.isCollapsed || selection.rangeCount === 0) {
        return clear()
      }
      const { anchorNode, focusNode } = selection
      if (
        !anchorNode ||
        !focusNode ||
        !container.contains(anchorNode) ||
        !container.contains(focusNode) ||
        isEditable(anchorNode) ||
        isEditable(focusNode)
      ) {
        return clear()
      }

      const text = selection.toString().replace(/\s+/g, ' ').trim()
      if (text.length < MIN_LEN) return clear()
      const range = selection.getRangeAt(0)
      const rect = range.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) return clear()

      const minLeft = Math.min(HALF_W + 12, window.innerWidth / 2)
      const below = rect.top < 116
      setSel({
        text,
        timestampSeconds: findTs(range.startContainer) ?? findTs(range.commonAncestorContainer),
        top: below ? Math.min(window.innerHeight - 55, rect.bottom + 10) : rect.top - 10,
        left: Math.min(
          Math.max(rect.left + rect.width / 2, minLeft),
          Math.max(minLeft, window.innerWidth - minLeft),
        ),
        below,
      })
    }

    const schedule = () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => {
        rafId = null
        evaluate()
      })
    }

    const onSelectionChange = () => {
      if (pointerDownRef.current) return
      const container = containerRef.current
      const selection = typeof window !== 'undefined' ? window.getSelection() : null
      if (
        !container ||
        !selection ||
        selection.isCollapsed ||
        selection.rangeCount === 0 ||
        !selection.anchorNode ||
        !container.contains(selection.anchorNode)
      ) {
        clear()
        return
      }
      schedule()
    }

    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return
      }
      pointerDownRef.current = true
    }

    const onPointerUp = () => {
      if (!pointerDownRef.current) return
      pointerDownRef.current = false
      schedule()
    }

    const onKeyUp = () => {
      const container = containerRef.current
      const selection = typeof window !== 'undefined' ? window.getSelection() : null
      if (
        container &&
        selection &&
        !selection.isCollapsed &&
        selection.anchorNode &&
        container.contains(selection.anchorNode)
      ) {
        schedule()
      }
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('pointerup', onPointerUp)
    document.addEventListener('keyup', onKeyUp)
    document.addEventListener('selectionchange', onSelectionChange)
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('pointerup', onPointerUp)
      document.removeEventListener('keyup', onKeyUp)
      document.removeEventListener('selectionchange', onSelectionChange)
    }
  }, [containerRef])

  const isMenuOpen = sel !== null
  React.useEffect(() => {
    if (!isMenuOpen) return
    const clear = () => setSel(null)
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menuRef.current) {
        window.getSelection()?.removeAllRanges()
        clear()
      }
    }
    const onMouseDown = (e: MouseEvent) => {
      if (!(menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target))) {
        clear()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onMouseDown)
    window.addEventListener('scroll', clear, { passive: true })
    window.addEventListener('resize', clear)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('scroll', clear)
      window.removeEventListener('resize', clear)
    }
  }, [isMenuOpen])

  if (!sel) return null

  const actions = [
    { label: 'Ask AI', Icon: MessageSquare, cls: 'text-primary', fn: onAskAI },
    { label: 'Create with quote', Icon: Sparkles, cls: 'text-primary', fn: onCreateWithQuote },
    { label: 'Copy link', Icon: Link2, cls: 'text-muted-foreground', fn: onCopyLink },
  ]

  return (
    <div
      ref={menuRef}
      role="toolbar"
      aria-label="Selection actions"
      style={{ top: `${sel.top}px`, left: `${sel.left}px` }}
      className={cn(
        'fixed z-50 flex w-max max-w-[calc(100vw-12px)] -translate-x-1/2 items-center gap-0.5 rounded-lg border border-border bg-popover px-1.5 py-1 text-popover-foreground shadow-lg animate-in fade-in-0 zoom-in-95',
        !sel.below && '-translate-y-full',
      )}
    >
      {actions.map(({ label, Icon, cls, fn }, idx) => (
        <React.Fragment key={label}>
          {idx > 0 && <span className="h-3.5 w-px bg-border" aria-hidden="true" />}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const { text, timestampSeconds } = sel
              setSel(null)
              window.getSelection()?.removeAllRanges()
              fn(text, timestampSeconds)
            }}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Icon className={cn('hidden h-3.5 w-3.5 sm:block', cls)} />
            <span>{label}</span>
          </button>
        </React.Fragment>
      ))}
    </div>
  )
}

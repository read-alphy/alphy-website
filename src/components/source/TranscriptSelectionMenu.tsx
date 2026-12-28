'use client'

import * as React from 'react'
import { Link2, MessageSquare, Sparkles } from 'lucide-react'

import { parseTimeToSeconds } from '@/lib/format-timestamp'
import { cn } from '@/lib/utils'
import { type SourceType } from '@/types/api'

export interface TranscriptSelectionMenuProps {
  containerRef: React.RefObject<HTMLElement | null>
  sourceType: SourceType
  sourceId: string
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

  React.useEffect(() => {
    let rafId: number | null = null
    const clear = () => setSel(null)

    const evaluate = () => {
      const container = containerRef.current
      const selection = typeof window !== 'undefined' ? window.getSelection() : null
      if (!container || !selection || selection.isCollapsed || selection.rangeCount === 0) return clear()
      const { anchorNode, focusNode } = selection
      if (
        !anchorNode ||
        !focusNode ||
        !container.contains(anchorNode) ||
        !container.contains(focusNode) ||
        isEditable(anchorNode) ||
        isEditable(focusNode)
      )
        return clear()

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
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menuRef.current) {
        window.getSelection()?.removeAllRanges()
        clear()
      }
    }
    const onMouseDown = (e: MouseEvent) => {
      if (!(menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target))) clear()
    }

    const docEvents = ['mouseup', 'keyup', 'selectionchange'] as const
    docEvents.forEach((ev) => document.addEventListener(ev, schedule))
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onMouseDown)
    window.addEventListener('scroll', clear, true)
    window.addEventListener('resize', clear)
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      docEvents.forEach((ev) => document.removeEventListener(ev, schedule))
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('scroll', clear, true)
      window.removeEventListener('resize', clear)
    }
  }, [containerRef])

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
        'fixed z-50 flex w-max max-w-[calc(100vw-12px)] -translate-x-1/2 items-center gap-0.5 rounded-full border border-border bg-popover/95 px-1.5 py-1 text-popover-foreground shadow-lg backdrop-blur-sm animate-in fade-in-0 zoom-in-95',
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
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-2 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Icon className={cn('hidden h-3.5 w-3.5 sm:block', cls)} />
            <span>{label}</span>
          </button>
        </React.Fragment>
      ))}
    </div>
  )
}

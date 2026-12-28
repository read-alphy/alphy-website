'use client'

import * as React from 'react'
import { Check, Copy, Loader2 } from 'lucide-react'

import { MarkdownRenderer } from '@/components/shared/MarkdownRenderer'
import { Button } from '@/components/ui/button'
import { normalizeChapters } from '@/lib/download'
import { formatSeconds, parseTimeToSeconds } from '@/lib/format-timestamp'
import { cn } from '@/lib/utils'
import { useToast } from '@/providers/toast-provider'
import { type SummaryContentShape, type SummaryItem } from '@/types/api'

import { type ReadingFontSize } from './TranscriptView'

export interface SummaryViewProps {
  summary: SummaryItem | null
  getCurrentTime: () => number | null
  subscribeTime: (listener: (seconds: number | null) => void) => () => void
  fontSize?: ReadingFontSize
  isProcessing?: boolean
  onSeek: (seconds: number) => void
}

interface NormalizedChapter {
  index: number
  title: string | null
  atSeconds: number | null
  markdownBody: string
}

const ChapterBody = React.memo(MarkdownRenderer)
const CHAPTER_BODY_CLASS = 'prose-p:my-3 prose-ul:my-3 prose-li:my-1 text-foreground/95'

const toBullets = (lines: string[]) =>
  lines
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => (/^[-*] /.test(l) ? l : `- ${l}`))
    .join('\n')

const bodyToMd = (body: string | string[] | null | undefined) =>
  !body ? '' : typeof body === 'string' ? body.trim() : Array.isArray(body) ? toBullets(body) : ''

function toNormalizedChapters(
  content: SummaryContentShape | null | undefined,
): NormalizedChapter[] {
  return normalizeChapters(content).reduce<NormalizedChapter[]>((acc, ch, index) => {
    const title = ch.title?.trim() || null
    const markdownBody = bodyToMd(ch.summary)
    if (title || markdownBody) {
      acc.push({
        index,
        title,
        atSeconds: parseTimeToSeconds(ch.at),
        markdownBody,
      })
    }
    return acc
  }, [])
}

const PROSE_SCALE: Record<ReadingFontSize, string> = {
  sm: 'text-sm leading-relaxed [&_.prose]:text-sm [&_.prose]:leading-relaxed',
  md: 'text-base leading-[1.75] [&_.prose]:text-base [&_.prose]:leading-[1.75]',
  lg: 'text-lg leading-[1.82] [&_.prose]:text-lg [&_.prose]:leading-[1.82]',
}
const TAKEAWAY_SCALE: Record<ReadingFontSize, string> = {
  sm: 'text-sm leading-relaxed',
  md: 'text-[15.5px] leading-[1.7]',
  lg: 'text-[17px] leading-[1.75]',
}

export function SummaryView({
  summary,
  getCurrentTime,
  subscribeTime,
  fontSize = 'md',
  isProcessing = false,
  onSeek,
}: SummaryViewProps) {
  const { toast } = useToast()
  const [copied, setCopied] = React.useState(false)
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  React.useEffect(
    () => () => {
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current)
    },
    [],
  )

  const takeaways = React.useMemo(
    () =>
      (summary?.key_takeaways ?? [])
        .map((t) => (typeof t === 'string' ? t.trim() : ''))
        .filter(Boolean),
    [summary?.key_takeaways],
  )
  const chapters = React.useMemo(
    () => toNormalizedChapters(summary?.summary_prettified ?? summary?.summary ?? null),
    [summary?.summary_prettified, summary?.summary],
  )
  const timedChapters = React.useMemo(
    () =>
      chapters.filter(
        (c): c is NormalizedChapter & { atSeconds: number } => c.atSeconds !== null,
      ),
    [chapters],
  )
  const namedChapters = React.useMemo(
    () => chapters.filter((ch) => ch.title !== null),
    [chapters],
  )

  const findActiveChapter = React.useCallback(
    (time: number | null): number => {
      if (time === null || timedChapters.length === 0) return -1
      const hit = timedChapters.find(
        (c, i) =>
          time >= c.atSeconds && (!timedChapters[i + 1] || time < timedChapters[i + 1].atSeconds),
      )
      return hit ? hit.index : -1
    },
    [timedChapters],
  )

  const [activeChapterIndex, setActiveChapterIndex] = React.useState<number>(() =>
    findActiveChapter(getCurrentTime()),
  )

  React.useEffect(() => {
    const sync = (time: number | null) => {
      const next = findActiveChapter(time)
      setActiveChapterIndex((prev) => (prev === next ? prev : next))
    }
    sync(getCurrentTime())
    return subscribeTime(sync)
  }, [findActiveChapter, getCurrentTime, subscribeTime])

  const copyTakeaways = async () => {
    if (!takeaways.length) return
    try {
      await navigator.clipboard.writeText(takeaways.map((item) => `• ${item}`).join('\n'))
      setCopied(true)
      toast({ title: 'Key takeaways copied', variant: 'success' })
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current)
      copyTimerRef.current = setTimeout(() => {
        setCopied(false)
        copyTimerRef.current = null
      }, 1800)
    } catch {
      toast({ title: 'Could not copy takeaways', variant: 'destructive' })
    }
  }

  if (!summary || (takeaways.length === 0 && chapters.length === 0)) {
    return (
      <section aria-label="Summary" className="py-10">
        <div className="rounded-xl border border-border bg-card/50 p-6 text-center">
          {isProcessing || summary?.complete === false ? (
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
              <p className="text-sm font-medium text-foreground">Generating summary…</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No summary is available for this language yet.
            </p>
          )}
        </div>
      </section>
    )
  }

  return (
    <article aria-label="Summary" className="space-y-8">
      {takeaways.length > 0 && (
        <section
          aria-labelledby="key-takeaways-heading"
          className="rounded-2xl bg-accent/50 p-4 sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2
                id="key-takeaways-heading"
                className="font-serif text-2xl font-semibold tracking-tight text-foreground"
              >
                Key Takeaways
              </h2>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void copyTakeaways()}
              className="h-9 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-primary" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </Button>
          </div>
          <ul className="space-y-3">
            {takeaways.map((point, idx) => (
              <li
                key={idx}
                className={cn('flex items-start gap-3 text-foreground/95', TAKEAWAY_SCALE[fontSize])}
              >
                <span
                  aria-hidden="true"
                  className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                />
                <span className="min-w-0 flex-1">{point}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {namedChapters.length >= 3 && (
        <nav aria-label="Chapter quick jump" className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Chapters
          </div>
          <div className="flex flex-wrap gap-1.5">
            {namedChapters.map((ch) => (
              <button
                key={ch.index}
                type="button"
                onClick={() =>
                  document
                    .getElementById(`summary-chapter-${ch.index}`)
                    ?.scrollIntoView({ block: 'start' })
                }
                className={cn(
                  'inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  activeChapterIndex === ch.index
                    ? 'border-primary/40 bg-primary/10 text-primary'
                    : 'border-border bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground',
                )}
              >
                {ch.atSeconds !== null && (
                  <span className="shrink-0 font-mono text-[11px] tabular-nums opacity-80">
                    {formatSeconds(ch.atSeconds)}
                  </span>
                )}
                <span className="truncate">{ch.title}</span>
              </button>
            ))}
          </div>
        </nav>
      )}

      {chapters.length > 0 && (
        <div className={PROSE_SCALE[fontSize]}>
          <h2 className="sr-only">Summary</h2>
          {chapters.map((ch) => {
            const isActive = activeChapterIndex === ch.index
            const timeLabel = ch.atSeconds !== null ? formatSeconds(ch.atSeconds) : ''
            return (
              <section
                key={ch.index}
                data-start={ch.atSeconds ?? undefined}
                id={`summary-chapter-${ch.index}`}
                className={cn(
                  'scroll-mt-5 border-t py-4 transition-colors',
                  isActive && 'border-primary/50',
                )}
              >
                {(ch.title || ch.atSeconds !== null) && (
                  <div className="mb-3 flex flex-wrap items-baseline gap-2.5">
                    {ch.atSeconds !== null && (
                      <button
                        type="button"
                        onClick={() => onSeek(ch.atSeconds as number)}
                        aria-label={`Jump to ${timeLabel}`}
                        className={cn(
                          'shrink-0 rounded-md px-2 py-1.5 font-mono text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          isActive
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted text-muted-foreground hover:bg-primary/15 hover:text-primary',
                        )}
                      >
                        [{timeLabel}]
                      </button>
                    )}
                    {ch.title && (
                      <h3 className="font-serif text-[1.4rem] font-semibold leading-snug tracking-tight text-foreground sm:text-2xl">
                        {ch.title}
                      </h3>
                    )}
                  </div>
                )}
                {ch.markdownBody && (
                  <ChapterBody content={ch.markdownBody} className={CHAPTER_BODY_CLASS} />
                )}
              </section>
            )
          })}
        </div>
      )}
    </article>
  )
}

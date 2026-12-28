'use client'

import Link from 'next/link'
import * as React from 'react'
import { ArrowUpRight, Check, Copy, RotateCcw, Send, Square, Trash2 } from 'lucide-react'

import { MarkdownRenderer } from '@/components/shared/MarkdownRenderer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { useStreamingSocket } from '@/hooks/use-streaming-socket'
import { formatSeconds, parseTimeToSeconds } from '@/lib/format-timestamp'
import { getSourceTypeMeta } from '@/lib/media-url'
import { cn } from '@/lib/utils'
import { useToast } from '@/providers/toast-provider'
import { type Answer, type AnswerSource, type SourceType } from '@/types/api'

export interface ResolvedCitationMeta {
  sourceType?: SourceType
  sourceId?: string
  title?: string | null
  creator?: string | null
}

export interface StreamingChatPanelProps {
  title: React.ReactNode
  headingId?: string
  placeholder: string
  submitLabel?: string
  emptyState?: string
  requireAuth?: boolean
  payloadExtra: Record<string, unknown>
  restFallback?: (question: string) => Promise<Answer>
  suggestedQuestions?: string[]
  headerExtra?: React.ReactNode
  resolveSource?: (source: AnswerSource) => ResolvedCitationMeta
  className?: string
}

interface ChatTurn {
  id: string
  question: string
  answer: string
  sources: AnswerSource[]
  status: 'streaming' | 'completed' | 'aborted' | 'error'
  error?: string
}

const CITE_MD_CLASS =
  "[&_a[href^='#cite-']]:mx-0.5 [&_a[href^='#cite-']]:inline-flex [&_a[href^='#cite-']]:rounded [&_a[href^='#cite-']]:bg-primary/10 [&_a[href^='#cite-']]:px-1 [&_a[href^='#cite-']]:font-mono [&_a[href^='#cite-']]:text-xs [&_a[href^='#cite-']]:font-semibold [&_a[href^='#cite-']]:text-primary [&_a[href^='#cite-']]:no-underline hover:[&_a[href^='#cite-']]:bg-primary/20"

function linkifyCitations(md: string, turnId: string, count: number): string {
  if (!md || count <= 0) return md
  return md.replace(/\[(\d+)\](?!\()/g, (m, n: string) => {
    const idx = Number(n)
    return Number.isInteger(idx) && idx >= 1 && idx <= count ? `[[${idx}]](#cite-${turnId}-${idx})` : m
  })
}

export function StreamingChatPanel({
  title,
  headingId,
  placeholder,
  submitLabel = 'Ask',
  emptyState = 'Ask a question to get a timestamped answer grounded in these transcripts.',
  requireAuth = false,
  payloadExtra,
  restFallback,
  suggestedQuestions,
  headerExtra,
  resolveSource,
  className,
}: StreamingChatPanelProps) {
  const { toast } = useToast()
  const socket = useStreamingSocket('qa')
  const [input, setInput] = React.useState('')
  const [turns, setTurns] = React.useState<ChatTurn[]>([])
  const [fallbackBusy, setFallbackBusy] = React.useState(false)
  const [copiedId, setCopiedId] = React.useState<string | null>(null)
  const [flashedId, setFlashedId] = React.useState<string | null>(null)

  const activeTurnRef = React.useRef<string | null>(null)
  const gotChunkRef = React.useRef(false)
  const counterRef = React.useRef(0)
  const isBusy = socket.isStreaming || fallbackBusy

  const updateTurn = React.useCallback(
    (id: string, fn: (t: ChatTurn) => ChatTurn) =>
      setTurns((prev) => prev.map((t) => (t.id === id ? fn(t) : t))),
    [],
  )

  const ask = React.useCallback(
    async (raw: string) => {
      const question = raw.trim()
      if (!question || isBusy) return
      const turnId = `turn-${++counterRef.current}`
      activeTurnRef.current = turnId
      gotChunkRef.current = false
      setFallbackBusy(false)
      setTurns((prev) => [
        ...prev,
        { id: turnId, question, answer: '', sources: [], status: 'streaming' },
      ])
      setInput('')

      await socket.connect({
        path: '/ws/question',
        requireAuth,
        payload: { question, ...payloadExtra },
        onSources: (sources) => {
          if (activeTurnRef.current === turnId) {
            updateTurn(turnId, (t) => ({ ...t, sources: Array.isArray(sources) ? sources : [] }))
          }
        },
        onChunk: (chunk) => {
          if (activeTurnRef.current !== turnId) return
          gotChunkRef.current = true
          updateTurn(turnId, (t) => ({ ...t, answer: t.answer + chunk }))
        },
        onComplete: () => {
          if (activeTurnRef.current === turnId) {
            updateTurn(turnId, (t) => ({
              ...t,
              status: t.status === 'streaming' ? 'completed' : t.status,
            }))
          }
        },
        onError: (wsErr) => {
          if (activeTurnRef.current !== turnId) return
          if (!gotChunkRef.current && restFallback) {
            setFallbackBusy(true)
            void restFallback(question)
              .then((res) => {
                if (activeTurnRef.current === turnId) {
                  updateTurn(turnId, (t) => ({
                    ...t,
                    answer: res.answer || '',
                    sources: Array.isArray(res.sources) ? res.sources : [],
                    status: 'completed',
                    error: undefined,
                  }))
                }
              })
              .catch((err: unknown) => {
                if (activeTurnRef.current === turnId) {
                  updateTurn(turnId, (t) => ({
                    ...t,
                    status: 'error',
                    error: err instanceof Error && err.message ? err.message : wsErr,
                  }))
                }
              })
              .finally(() => {
                if (activeTurnRef.current === turnId) setFallbackBusy(false)
              })
            return
          }
          updateTurn(turnId, (t) => ({ ...t, status: 'error', error: wsErr }))
        },
      })
    },
    [isBusy, payloadExtra, requireAuth, restFallback, socket, updateTurn],
  )

  const handleStop = () => {
    const id = activeTurnRef.current
    activeTurnRef.current = null
    setFallbackBusy(false)
    socket.abort()
    if (id) updateTurn(id, (t) => ({ ...t, status: t.status === 'streaming' ? 'aborted' : t.status }))
  }

  const handleCopy = async (turn: ChatTurn) => {
    try {
      await navigator.clipboard.writeText(turn.answer)
      setCopiedId(turn.id)
      toast({ title: 'Answer copied', variant: 'success' })
      setTimeout(() => setCopiedId((c) => (c === turn.id ? null : c)), 1800)
    } catch {
      toast({ title: 'Could not copy to clipboard', variant: 'destructive' })
    }
  }

  const handleCitationClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const id = (e.target as HTMLElement | null)
      ?.closest('a[href^="#cite-"]')
      ?.getAttribute('href')
      ?.slice(1)
    if (!id) return
    e.preventDefault()
    const passage = document.getElementById(id)
    passage?.focus({ preventScroll: true })
    passage?.scrollIntoView({ block: 'center' })
    setFlashedId(id)
    setTimeout(() => setFlashedId((c) => (c === id ? null : c)), 2000)
  }

  const suggestions = Array.from(new Set((suggestedQuestions ?? []).filter((q) => q.trim()))).slice(0, 4)

  return (
    <Card className={cn('min-w-0 shadow-none [overflow-wrap:anywhere]', className)}>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 p-4 pb-3 sm:p-6 sm:pb-4">
        <h2 id={headingId} className="flex items-center gap-2 font-serif text-2xl font-semibold">
          {title}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          {headerExtra}
          {turns.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isBusy}
              onClick={() => {
                activeTurnRef.current = null
                setFallbackBusy(false)
                socket.reset()
                setTurns([])
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-4 pt-0 sm:p-6 sm:pt-0">
        {!turns.length && suggestions.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {suggestions.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isBusy}
                onClick={() => void ask(q)}
                className="rounded-lg border border-border bg-secondary/50 px-3 py-2.5 text-left text-sm leading-snug text-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        ) : null}

        {turns.length > 0 ? (
          <div className="divide-y" onClick={handleCitationClick}>
            {turns.map((turn) => (
              <article
                key={turn.id}
                className="space-y-4 py-4 first:pt-0"
                aria-busy={turn.status === 'streaming'}
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 text-base font-semibold leading-snug text-foreground">
                    {turn.question}
                  </h3>
                  <div className="flex shrink-0 items-center gap-1">
                    {turn.answer ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label="Copy answer"
                        onClick={() => void handleCopy(turn)}
                      >
                        {copiedId === turn.id ? (
                          <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                    ) : null}
                    {turn.status !== 'streaming' ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label="Retry question"
                        disabled={isBusy}
                        onClick={() => void ask(turn.question)}
                      >
                        <RotateCcw className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>
                </div>

                {turn.status === 'error' ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                  >
                    <p>{turn.error || 'Could not generate an answer.'}</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      disabled={isBusy}
                      onClick={() => void ask(turn.question)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Retry
                    </Button>
                  </div>
                ) : (
                  <div
                    className="max-w-[68ch] overflow-x-auto text-sm leading-relaxed sm:text-[15px]"
                    aria-live="polite"
                    aria-busy={turn.status === 'streaming'}
                  >
                    {turn.answer ? (
                      <MarkdownRenderer
                        content={linkifyCitations(turn.answer, turn.id, turn.sources.length)}
                        className={CITE_MD_CLASS}
                      />
                    ) : turn.status === 'streaming' ? (
                      <div className="space-y-2 py-1">
                        <Skeleton className="h-4 w-5/6" />
                        <Skeleton className="h-4 w-3/4" />
                      </div>
                    ) : turn.status === 'completed' ? (
                      <p>No answer received. Try again.</p>
                    ) : null}
                    {turn.status === 'streaming' ? (
                      <span
                        aria-label="Streaming response"
                        className="mt-1 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-primary align-middle"
                      />
                    ) : null}
                    {turn.status === 'aborted' ? (
                      <p className="mt-2 text-xs text-muted-foreground">Generation stopped.</p>
                    ) : null}
                  </div>
                )}

                {turn.sources.length > 0 ? (
                  <div className="space-y-2.5 pt-2">
                    <Separator />
                    <p className="pt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Cited Passages ({turn.sources.length})
                    </p>
                    <div className="grid grid-cols-1 gap-2.5">
                      {turn.sources.map((src, idx) => {
                        const cid = `cite-${turn.id}-${idx + 1}`
                        const secs = parseTimeToSeconds(src.start ?? src.at)
                        const time = secs !== null ? formatSeconds(secs) : null
                        const meta = resolveSource?.(src)
                        const sType = src.source_type ?? meta?.sourceType
                        const sId = src.source_id ?? meta?.sourceId
                        const badge = sType ? getSourceTypeMeta(sType) : null
                        const href =
                          sType && sId
                            ? `/${encodeURIComponent(sType)}/${encodeURIComponent(sId)}${secs !== null ? `?t=${Math.floor(secs)}` : ''}`
                            : null
                        const creator = src.creator_name?.trim() || meta?.creator?.trim() || null
                        const body = (
                          <div className="flex items-start gap-3">
                            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10 font-mono text-xs font-semibold text-primary">
                              [{idx + 1}]
                            </span>
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="line-clamp-1 text-sm font-semibold text-foreground group-hover:text-primary">
                                  {src.title?.trim() || meta?.title?.trim() || 'Source passage'}
                                </span>
                                {badge ? (
                                  <span
                                    className={cn(
                                      'rounded border px-1.5 py-0.5 text-[10px] font-medium',
                                      badge.badgeClass,
                                    )}
                                  >
                                    {badge.shortLabel}
                                  </span>
                                ) : null}
                                {time !== null ? (
                                  <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-medium text-secondary-foreground">
                                    [{time}]
                                  </span>
                                ) : null}
                              </div>
                              {creator ? (
                                <p className="text-xs text-muted-foreground">{creator}</p>
                              ) : null}
                              {src.text ? (
                                <p className="line-clamp-3 text-xs leading-relaxed text-foreground/85">
                                  &ldquo;{src.text.trim()}&rdquo;
                                </p>
                              ) : null}
                            </div>
                            {href ? (
                              <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" />
                            ) : null}
                          </div>
                        )
                        const cls = cn(
                          'rounded-lg border border-border bg-card p-3',
                          flashedId === cid && 'citation-flash',
                        )
                        return href ? (
                          <Link
                            key={cid}
                            id={cid}
                            href={href}
                            className={cn(
                              cls,
                              'group block transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            )}
                          >
                            {body}
                          </Link>
                        ) : (
                          <div key={cid} id={cid} className={cls}>
                            {body}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <div className="text-sm leading-relaxed text-muted-foreground">{emptyState}</div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault()
            void ask(input)
          }}
          className="space-y-2.5 pt-1"
        >
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                if (!isBusy && input.trim()) void ask(input)
              }
            }}
            placeholder={placeholder}
            aria-label={placeholder}
            rows={2}
            disabled={isBusy}
            className="min-h-24 resize-y text-base sm:text-sm"
          />
          <div className="flex justify-end gap-2">
            {isBusy ? (
              <Button type="button" variant="outline" size="sm" onClick={handleStop}>
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop
              </Button>
            ) : (
              <Button type="submit" size="sm" disabled={!input.trim()}>
                <Send className="h-3.5 w-3.5" />
                {submitLabel}
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

'use client'

import Link from 'next/link'
import dynamic from 'next/dynamic'
import * as React from 'react'
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  Copy,
  Loader2,
  RotateCcw,
  Send,
  Square,
  Trash2,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { useStreamingSocket } from '@/hooks/use-streaming-socket'
import { ApiError } from '@/lib/api/client'
import { formatSeconds, parseTimeToSeconds } from '@/lib/format-timestamp'
import { getSourceTypeMeta } from '@/lib/media-url'
import { cn } from '@/lib/utils'
import { useToast } from '@/providers/toast-provider'
import { type Answer, type AnswerSource, type SourceType } from '@/types/api'

const loadMarkdownRenderer = () =>
  import('@/components/shared/MarkdownRenderer').then((m) => m.MarkdownRenderer)

const LazyMarkdownRenderer = dynamic(loadMarkdownRenderer, {
  ssr: false,
  loading: () => (
    <div className="space-y-2 py-1">
      <Skeleton className="h-4 w-5/6" />
      <Skeleton className="h-4 w-3/4" />
    </div>
  ),
})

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
  inputAriaLabel?: string
  submitLabel?: string
  emptyState?: string
  requireAuth?: boolean
  payloadExtra: Record<string, unknown>
  restFallback?: (question: string, signal?: AbortSignal) => Promise<Answer>
  suggestedQuestions?: string[]
  headerExtra?: React.ReactNode
  resolveSource?: (source: AnswerSource) => ResolvedCitationMeta
  className?: string
  variant?: 'card' | 'embedded'
  prefillRequest?: { text: string; nonce: number } | null
  loginHref?: string
  onCitationClick?: (seconds: number | null) => void
}

interface ChatTurn {
  id: string
  question: string
  answer: string
  sources: AnswerSource[]
  status: 'streaming' | 'completed' | 'aborted' | 'error'
  error?: string
  requiresAuth?: boolean
}

const CITE_MD_CLASS_CARD =
  "[&_a[href^='#cite-']]:mx-0.5 [&_a[href^='#cite-']]:inline-flex [&_a[href^='#cite-']]:rounded [&_a[href^='#cite-']]:bg-primary/10 [&_a[href^='#cite-']]:px-1 [&_a[href^='#cite-']]:font-mono [&_a[href^='#cite-']]:text-xs [&_a[href^='#cite-']]:font-semibold [&_a[href^='#cite-']]:text-primary [&_a[href^='#cite-']]:no-underline hover:[&_a[href^='#cite-']]:bg-primary/20"

const CITE_MD_CLASS_EMBEDDED =
  "prose-sm leading-relaxed prose-p:my-2 prose-ul:my-2 [&_a[href^='#cite-']]:mx-0.5 [&_a[href^='#cite-']]:inline-flex [&_a[href^='#cite-']]:items-center [&_a[href^='#cite-']]:rounded [&_a[href^='#cite-']]:bg-primary/10 [&_a[href^='#cite-']]:px-1 [&_a[href^='#cite-']]:font-mono [&_a[href^='#cite-']]:text-[11px] [&_a[href^='#cite-']]:font-semibold [&_a[href^='#cite-']]:text-primary [&_a[href^='#cite-']]:no-underline hover:[&_a[href^='#cite-']]:bg-primary/20"

const isAuthErr = (msg: string) => /401|unauthorized|sign in|authentication|login/i.test(msg)

function linkifyCitations(md: string, count: number, prefix: string): string {
  if (!md || count <= 0) return md
  return md.replace(/\[(\d+)\](?!\()/g, (full, raw: string) => {
    const n = Number(raw)
    return Number.isInteger(n) && n >= 1 && n <= count ? `[\\[${n}\\]](#cite-${prefix}${n})` : full
  })
}

interface ComposerProps {
  variant: 'card' | 'embedded'
  placeholder: string
  inputAriaLabel?: string
  submitLabel: string
  isBusy: boolean
  prefillRequest?: { text: string; nonce: number } | null
  onSubmit: (question: string) => void
  onStop: () => void
  onPreload: () => void
}

const Composer = React.memo(function Composer({
  variant,
  placeholder,
  inputAriaLabel,
  submitLabel,
  isBusy,
  prefillRequest,
  onSubmit,
  onStop,
  onPreload,
}: ComposerProps) {
  const [input, setInput] = React.useState('')
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null)
  const lastPrefillRef = React.useRef(-1)

  React.useEffect(() => {
    if (!prefillRequest || prefillRequest.nonce === lastPrefillRef.current) return
    lastPrefillRef.current = prefillRequest.nonce
    setInput(prefillRequest.text)
    onPreload()
    requestAnimationFrame(() => textareaRef.current?.focus())
  }, [prefillRequest, onPreload])

  const triggerSubmit = () => {
    const trimmed = input.trim()
    if (!trimmed || isBusy) return
    setInput('')
    onSubmit(trimmed)
  }

  if (variant === 'embedded') {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          triggerSubmit()
        }}
        className="border-t border-border bg-card/60 p-3"
      >
        <div className="relative flex items-end gap-2">
          <Textarea
            ref={textareaRef}
            value={input}
            onFocus={onPreload}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                triggerSubmit()
              }
            }}
            placeholder={placeholder}
            aria-label={inputAriaLabel ?? placeholder}
            rows={2}
            className="min-h-[48px] max-h-36 resize-none rounded-xl pr-14 text-base sm:text-sm"
          />
          {isBusy ? (
            <Button
              type="button"
              size="icon"
              variant="destructive"
              aria-label="Stop generating"
              className="absolute bottom-2 right-2 h-9 w-9 rounded-lg"
              onClick={onStop}
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon"
              disabled={!input.trim()}
              aria-label="Send question"
              className="absolute bottom-2 right-2 h-9 w-9 rounded-lg"
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
          )}
        </div>
      </form>
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        triggerSubmit()
      }}
      className="space-y-2.5 pt-1"
    >
      <Textarea
        ref={textareaRef}
        value={input}
        onFocus={onPreload}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            triggerSubmit()
          }
        }}
        placeholder={placeholder}
        aria-label={inputAriaLabel ?? placeholder}
        rows={2}
        disabled={isBusy}
        className="min-h-24 resize-y text-base sm:text-sm"
      />
      <div className="flex justify-end gap-2">
        {isBusy ? (
          <Button type="button" variant="outline" size="sm" onClick={onStop}>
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
  )
})

interface ChatTurnRowProps {
  turn: ChatTurn
  variant: 'card' | 'embedded'
  isCopied: boolean
  isBusy: boolean
  flashedId: string | null
  loginHref?: string
  resolveSource?: (source: AnswerSource) => ResolvedCitationMeta
  onCopy: (id: string, text: string) => void
  onRetry: (question: string) => void
  onCitationClick?: (seconds: number | null) => void
  onCiteJump: (citeId: string) => void
}

const ChatTurnRow = React.memo(function ChatTurnRow({
  turn,
  variant,
  isCopied,
  isBusy,
  flashedId,
  loginHref,
  resolveSource,
  onCopy,
  onRetry,
  onCitationClick,
  onCiteJump,
}: ChatTurnRowProps) {
  const isStreaming = turn.status === 'streaming'
  const list = turn.sources

  if (variant === 'embedded') {
    const handleEmbeddedCiteClick = (e: React.MouseEvent<HTMLDivElement>) => {
      const anchor = (e.target as HTMLElement | null)?.closest('a[href^="#cite-"]')
      if (!anchor || !list.length) return
      e.preventDefault()
      const idx = Number((anchor.getAttribute('href') || '').replace('#cite-', '')) - 1
      const item = list[idx]
      if (item) onCitationClick?.(parseTimeToSeconds(item.start ?? item.at))
    }

    return (
      <div className="space-y-4">
        <div className="flex justify-end">
          <div className="max-w-[88%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2.5 text-sm leading-relaxed text-primary-foreground shadow-sm">
            {turn.question}
          </div>
        </div>

        <div className="space-y-3 px-1 py-2">
          {turn.answer ? (
            <div onClick={handleEmbeddedCiteClick}>
              <LazyMarkdownRenderer
                content={linkifyCitations(turn.answer, list.length, '')}
                className={CITE_MD_CLASS_EMBEDDED}
              />
            </div>
          ) : isStreaming ? (
            <div className="flex items-center gap-2 py-1 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
              <span>Searching transcript…</span>
            </div>
          ) : turn.status === 'aborted' ? (
            <p className="text-sm text-muted-foreground">Stopped.</p>
          ) : null}

          {turn.error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              <p className="font-medium">{turn.error}</p>
              {turn.requiresAuth && loginHref && (
                <Button asChild size="sm" variant="outline" className="mt-2 h-7 text-xs">
                  <Link href={loginHref}>Sign in to continue</Link>
                </Button>
              )}
            </div>
          )}

          {list.length > 0 && (
            <div className="space-y-1.5 border-t border-border/80 pt-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Citations
              </div>
              {list.map((src, idx) => {
                const secs = parseTimeToSeconds(src.start ?? src.at)
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onCitationClick?.(secs)}
                    className="group flex w-full items-start gap-2 rounded-lg border border-border/70 bg-card/60 px-2.5 py-2 text-left transition-colors hover:border-primary/40 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="mt-0.5 shrink-0 rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
                      [{idx + 1}]
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      {secs !== null && (
                        <span className="font-mono text-[11px] font-medium tabular-nums text-muted-foreground group-hover:text-primary">
                          {formatSeconds(secs)}
                        </span>
                      )}
                      <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground group-hover:text-foreground">
                        {src.text}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {!isStreaming && (turn.answer || turn.error || turn.status === 'aborted') && (
            <div className="flex items-center gap-1 pt-0.5">
              {turn.answer && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onCopy(turn.id, turn.answer)}
                  className="h-9 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  {isCopied ? (
                    <Check className="h-3 w-3 text-primary" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>{isCopied ? 'Copied' : 'Copy'}</span>
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isBusy}
                onClick={() => onRetry(turn.question)}
                className="h-9 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Retry</span>
              </Button>
            </div>
          )}
        </div>
      </div>
    )
  }

  const handleCardCiteClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const id = (e.target as HTMLElement | null)
      ?.closest('a[href^="#cite-"]')
      ?.getAttribute('href')
      ?.slice(1)
    if (!id) return
    e.preventDefault()
    onCiteJump(id)
  }

  return (
    <article
      className="space-y-4 py-4 first:pt-0"
      aria-busy={isStreaming}
      onClick={handleCardCiteClick}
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
              onClick={() => onCopy(turn.id, turn.answer)}
            >
              {isCopied ? (
                <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
          ) : null}
          {!isStreaming ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              aria-label="Retry question"
              disabled={isBusy}
              onClick={() => onRetry(turn.question)}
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
            onClick={() => onRetry(turn.question)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      ) : (
        <div
          className="max-w-[68ch] overflow-x-auto text-sm leading-relaxed sm:text-[15px]"
          aria-live="polite"
          aria-busy={isStreaming}
        >
          {turn.answer ? (
            <LazyMarkdownRenderer
              content={linkifyCitations(turn.answer, list.length, `${turn.id}-`)}
              className={CITE_MD_CLASS_CARD}
            />
          ) : isStreaming ? (
            <div className="space-y-2 py-1">
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          ) : turn.status === 'completed' ? (
            <p>No answer received. Try again.</p>
          ) : null}
          {isStreaming ? (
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

      {list.length > 0 ? (
        <div className="space-y-2.5 pt-2">
          <Separator />
          <p className="pt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Cited Passages ({list.length})
          </p>
          <div className="grid grid-cols-1 gap-2.5">
            {list.map((src, idx) => {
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
                    {creator ? <p className="text-xs text-muted-foreground">{creator}</p> : null}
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
                <div key={cid} id={cid} tabIndex={-1} className={cls}>
                  {body}
                </div>
              )
            })}
          </div>
        </div>
      ) : null}
    </article>
  )
})

export function StreamingChatPanel({
  title,
  headingId,
  placeholder,
  inputAriaLabel,
  submitLabel = 'Ask',
  emptyState = 'Ask a question to get a timestamped answer grounded in these transcripts.',
  requireAuth = false,
  payloadExtra,
  restFallback,
  suggestedQuestions,
  headerExtra,
  resolveSource,
  className,
  variant = 'card',
  prefillRequest,
  loginHref,
  onCitationClick,
}: StreamingChatPanelProps) {
  const { toast } = useToast()
  const { isStreaming, connect, abort, reset } = useStreamingSocket('qa')
  const [turns, setTurns] = React.useState<ChatTurn[]>([])
  const [fallbackBusy, setFallbackBusy] = React.useState(false)
  const [copiedId, setCopiedId] = React.useState<string | null>(null)
  const [flashedId, setFlashedId] = React.useState<string | null>(null)

  const activeTurnRef = React.useRef<string | null>(null)
  const gotChunkRef = React.useRef(false)
  const counterRef = React.useRef(0)
  const fallbackControllerRef = React.useRef<AbortController | null>(null)
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const flashTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const scrollPaneRef = React.useRef<HTMLDivElement | null>(null)
  const shouldAutoScrollRef = React.useRef(true)

  const isBusy = isStreaming || fallbackBusy

  React.useEffect(
    () => () => {
      fallbackControllerRef.current?.abort()
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current)
      if (flashTimerRef.current !== null) clearTimeout(flashTimerRef.current)
    },
    [],
  )

  React.useEffect(() => {
    if (variant !== 'embedded' || !shouldAutoScrollRef.current) return
    const pane = scrollPaneRef.current
    if (pane) pane.scrollTop = pane.scrollHeight
  }, [turns, variant])

  const preloadMarkdown = React.useCallback(() => {
    void loadMarkdownRenderer()
  }, [])

  const updateTurn = React.useCallback(
    (id: string, fn: (t: ChatTurn) => ChatTurn) =>
      setTurns((prev) => prev.map((t) => (t.id === id ? fn(t) : t))),
    [],
  )

  const ask = React.useCallback(
    async (raw: string) => {
      const question = raw.trim()
      if (!question || isBusy) return
      preloadMarkdown()
      shouldAutoScrollRef.current = true
      fallbackControllerRef.current?.abort()
      fallbackControllerRef.current = null

      const turnId = `turn-${++counterRef.current}`
      activeTurnRef.current = turnId
      gotChunkRef.current = false
      setFallbackBusy(false)
      setTurns((prev) => [
        ...prev,
        { id: turnId, question, answer: '', sources: [], status: 'streaming' },
      ])

      await connect({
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
          const authFailed = isAuthErr(wsErr)
          if (!gotChunkRef.current && restFallback && !(loginHref && authFailed)) {
            const controller = new AbortController()
            fallbackControllerRef.current = controller
            setFallbackBusy(true)
            void restFallback(question, controller.signal)
              .then((res) => {
                if (controller.signal.aborted || activeTurnRef.current !== turnId) return
                updateTurn(turnId, (t) => ({
                  ...t,
                  answer: res.answer || '',
                  sources: Array.isArray(res.sources) ? res.sources : [],
                  status: 'completed',
                  error: undefined,
                  requiresAuth: false,
                }))
              })
              .catch((err: unknown) => {
                if (controller.signal.aborted || activeTurnRef.current !== turnId) return
                const msg = err instanceof Error && err.message ? err.message : wsErr
                updateTurn(turnId, (t) => ({
                  ...t,
                  status: 'error',
                  error: msg,
                  requiresAuth: (err instanceof ApiError && err.isUnauthorized) || isAuthErr(msg),
                }))
              })
              .finally(() => {
                if (fallbackControllerRef.current === controller) {
                  fallbackControllerRef.current = null
                  setFallbackBusy(false)
                }
              })
            return
          }
          updateTurn(turnId, (t) => ({
            ...t,
            status: 'error',
            error: wsErr,
            requiresAuth: authFailed,
          }))
        },
      })
    },
    [connect, isBusy, loginHref, payloadExtra, preloadMarkdown, requireAuth, restFallback, updateTurn],
  )

  const handleStop = React.useCallback(() => {
    const id = activeTurnRef.current
    activeTurnRef.current = null
    fallbackControllerRef.current?.abort()
    fallbackControllerRef.current = null
    setFallbackBusy(false)
    abort()
    if (id) {
      updateTurn(id, (t) => ({ ...t, status: t.status === 'streaming' ? 'aborted' : t.status }))
    }
  }, [abort, updateTurn])

  const handleClear = React.useCallback(() => {
    activeTurnRef.current = null
    fallbackControllerRef.current?.abort()
    fallbackControllerRef.current = null
    setFallbackBusy(false)
    reset()
    setTurns([])
  }, [reset])

  const handleCopy = React.useCallback(
    async (id: string, text: string) => {
      if (!text.trim()) return
      try {
        await navigator.clipboard.writeText(text)
        setCopiedId(id)
        toast({ title: 'Answer copied', variant: 'success' })
        if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current)
        copyTimerRef.current = setTimeout(() => {
          setCopiedId((c) => (c === id ? null : c))
          copyTimerRef.current = null
        }, 1800)
      } catch {
        toast({ title: 'Could not copy answer', variant: 'destructive' })
      }
    },
    [toast],
  )

  const handleRetry = React.useCallback(
    (question: string) => {
      void ask(question)
    },
    [ask],
  )

  const handleCiteJump = React.useCallback((id: string) => {
    const passage = document.getElementById(id)
    passage?.focus({ preventScroll: true })
    passage?.scrollIntoView({ block: 'center' })
    setFlashedId(id)
    if (flashTimerRef.current !== null) clearTimeout(flashTimerRef.current)
    flashTimerRef.current = setTimeout(() => {
      setFlashedId((c) => (c === id ? null : c))
      flashTimerRef.current = null
    }, 2000)
  }, [])

  const maxSuggestions = variant === 'embedded' ? 6 : 4
  const suggestions = React.useMemo(
    () =>
      Array.from(new Set((suggestedQuestions ?? []).map((q) => q.trim()).filter(Boolean))).slice(
        0,
        maxSuggestions,
      ),
    [suggestedQuestions, maxSuggestions],
  )

  if (variant === 'embedded') {
    return (
      <div className={cn('flex h-full min-h-0 flex-col', className)}>
        <div
          ref={scrollPaneRef}
          onScroll={(e) => {
            const el = e.currentTarget
            shouldAutoScrollRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 48
          }}
          className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4"
        >
          {turns.length === 0 ? (
            <div className="space-y-5 px-1 py-4">
              <div className="flex items-center gap-2 font-serif text-2xl font-semibold leading-tight tracking-tight text-foreground">
                {title}
              </div>
              {suggestions.length > 0 && (
                <div className="space-y-2" aria-label="Suggested questions">
                  <div className="flex flex-col gap-1.5">
                    {suggestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        disabled={isBusy}
                        onMouseEnter={preloadMarkdown}
                        onFocus={preloadMarkdown}
                        onClick={() => void ask(q)}
                        className="rounded-xl border bg-card px-4 py-3 text-left text-sm leading-relaxed text-foreground/90 transition-colors hover:border-primary/40 hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isBusy}
                  onClick={handleClear}
                  className="h-9 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </Button>
              </div>
              {turns.map((turn) => (
                <ChatTurnRow
                  key={turn.id}
                  turn={turn}
                  variant="embedded"
                  isCopied={copiedId === turn.id}
                  isBusy={isBusy}
                  flashedId={flashedId}
                  loginHref={loginHref}
                  onCopy={handleCopy}
                  onRetry={handleRetry}
                  onCitationClick={onCitationClick}
                  onCiteJump={handleCiteJump}
                />
              ))}
            </div>
          )}
        </div>

        <Composer
          variant="embedded"
          placeholder={placeholder}
          inputAriaLabel={inputAriaLabel}
          submitLabel={submitLabel}
          isBusy={isBusy}
          prefillRequest={prefillRequest}
          onSubmit={handleRetry}
          onStop={handleStop}
          onPreload={preloadMarkdown}
        />
      </div>
    )
  }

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
              onClick={handleClear}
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
                onMouseEnter={preloadMarkdown}
                onFocus={preloadMarkdown}
                onClick={() => void ask(q)}
                className="rounded-lg border border-border bg-secondary/50 px-3 py-2.5 text-left text-sm leading-snug text-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        ) : null}

        {turns.length > 0 ? (
          <div className="divide-y">
            {turns.map((turn) => (
              <ChatTurnRow
                key={turn.id}
                turn={turn}
                variant="card"
                isCopied={copiedId === turn.id}
                isBusy={isBusy}
                flashedId={flashedId}
                resolveSource={resolveSource}
                onCopy={handleCopy}
                onRetry={handleRetry}
                onCiteJump={handleCiteJump}
              />
            ))}
          </div>
        ) : (
          <div className="text-sm leading-relaxed text-muted-foreground">{emptyState}</div>
        )}

        <Composer
          variant="card"
          placeholder={placeholder}
          inputAriaLabel={inputAriaLabel}
          submitLabel={submitLabel}
          isBusy={isBusy}
          prefillRequest={prefillRequest}
          onSubmit={handleRetry}
          onStop={handleStop}
          onPreload={preloadMarkdown}
        />
      </CardContent>
    </Card>
  )
}

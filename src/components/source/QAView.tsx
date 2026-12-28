'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowUp, Check, Copy, Loader2, MessageSquare, RotateCcw, Square, Trash2 } from 'lucide-react'

import { MarkdownRenderer } from '@/components/shared/MarkdownRenderer'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useStreamingSocket } from '@/hooks/use-streaming-socket'
import { ApiError } from '@/lib/api/client'
import { askSourceQuestion } from '@/lib/api/endpoints'
import { formatSeconds, parseTimeToSeconds } from '@/lib/format-timestamp'
import { useToast } from '@/providers/toast-provider'
import { type AnswerSource, type SourceType, type SummaryItem } from '@/types/api'

export interface QAViewProps {
  sourceType: SourceType
  sourceId: string
  summary: SummaryItem | null
  prefillRequest?: { text: string; nonce: number } | null
  onCitationClick: (seconds: number | null) => void
}

interface QAMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources?: AnswerSource[]
  error?: string | null
  requiresAuth?: boolean
  isStreaming?: boolean
}

const linkifyCitations = (md: string, count: number) =>
  count > 0 && md
    ? md.replace(/\[(\d+)\](?!\()/g, (full, raw: string) => {
        const n = Number(raw)
        return Number.isInteger(n) && n >= 1 && n <= count ? `[\\[${n}\\]](#cite-${n})` : full
      })
    : md

const isAuthErr = (msg: string) => /401|unauthorized|sign in|authentication|login/i.test(msg)

export function QAView({ sourceType, sourceId, summary, prefillRequest, onCitationClick }: QAViewProps) {
  const { toast } = useToast()
  const { isStreaming, connect, abort, reset } = useStreamingSocket('qa')

  const [messages, setMessages] = React.useState<QAMessage[]>([])
  const [input, setInput] = React.useState('')
  const [copiedId, setCopiedId] = React.useState<string | null>(null)
  const [isRestLoading, setIsRestLoading] = React.useState(false)

  const fallback = React.useRef<AbortController | null>(null)
  React.useEffect(() => () => fallback.current?.abort(), [])

  const scrollEndRef = React.useRef<HTMLDivElement | null>(null)
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null)
  const lastPrefillRef = React.useRef(-1)
  const idCounterRef = React.useRef(0)

  const isBusy = isStreaming || isRestLoading
  const starters = React.useMemo(
    () =>
      summary?.key_qa
        ? Object.keys(summary.key_qa)
            .map((q) => q.trim())
            .filter(Boolean)
            .slice(0, 6)
        : [],
    [summary?.key_qa],
  )

  React.useEffect(() => {
    if (!prefillRequest || prefillRequest.nonce === lastPrefillRef.current) return
    lastPrefillRef.current = prefillRequest.nonce
    setInput(prefillRequest.text)
    requestAnimationFrame(() => textareaRef.current?.focus())
  }, [prefillRequest])

  React.useEffect(() => {
    const pane = scrollEndRef.current?.parentElement
    if (pane) pane.scrollTop = pane.scrollHeight
  }, [messages])

  const patch = (id: string, fn: (m: QAMessage) => QAMessage) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? fn(m) : m)))

  const submitQuestion = React.useCallback(
    async (raw: string) => {
      const question = raw.trim()
      if (!question || isBusy) return

      const userId = `u-${Date.now()}-${++idCounterRef.current}`
      const assistantId = `a-${Date.now()}-${++idCounterRef.current}`
      setInput('')
      setMessages((prev) => [
        ...prev,
        { id: userId, role: 'user', content: question },
        { id: assistantId, role: 'assistant', content: '', sources: [], isStreaming: true },
      ])

      let gotChunk = false
      let didFallback = false

      const restFallback = async () => {
        if (didFallback) return
        didFallback = true
        const controller = new AbortController()
        fallback.current = controller
        setIsRestLoading(true)
        try {
          const res = await askSourceQuestion(sourceType, sourceId, question, controller.signal)
          if (controller.signal.aborted) return
          patch(assistantId, (m) => ({
            ...m,
            content: res.answer || '',
            sources: res.sources ?? [],
            error: null,
            requiresAuth: false,
            isStreaming: false,
          }))
        } catch (err) {
          if (controller.signal.aborted) return
          const msg = err instanceof Error ? err.message : 'Unable to answer right now.'
          patch(assistantId, (m) => ({
            ...m,
            error: msg,
            requiresAuth: (err instanceof ApiError && err.isUnauthorized) || isAuthErr(msg),
            isStreaming: false,
          }))
        } finally {
          if (fallback.current === controller) {
            setIsRestLoading(false)
            fallback.current = null
          }
        }
      }

      await connect({
        payload: { question, source: { source_type: sourceType, source_id: sourceId } },
        requireAuth: false,
        onChunk: (chunk) => {
          gotChunk = true
          patch(assistantId, (m) => ({ ...m, content: m.content + chunk }))
        },
        onSources: (sources) => patch(assistantId, (m) => ({ ...m, sources })),
        onComplete: () => patch(assistantId, (m) => ({ ...m, isStreaming: false })),
        onError: (wsErr) => {
          if (!gotChunk && !isAuthErr(wsErr)) return void restFallback()
          patch(assistantId, (m) => ({
            ...m,
            error: wsErr,
            requiresAuth: isAuthErr(wsErr),
            isStreaming: false,
          }))
        },
      })
    },
    [connect, isBusy, sourceId, sourceType],
  )

  const handleCopy = async (msg: QAMessage) => {
    if (!msg.content.trim()) return
    try {
      await navigator.clipboard.writeText(msg.content)
      setCopiedId(msg.id)
      toast({ title: 'Answer copied', variant: 'success' })
      setTimeout(() => setCopiedId((c) => (c === msg.id ? null : c)), 1800)
    } catch {
      toast({ title: 'Could not copy answer', variant: 'destructive' })
    }
  }

  const handleCiteClick = (e: React.MouseEvent<HTMLDivElement>, sources?: AnswerSource[]) => {
    const anchor = (e.target as HTMLElement | null)?.closest('a[href^="#cite-"]')
    if (!anchor || !sources?.length) return
    e.preventDefault()
    const item = sources[Number((anchor.getAttribute('href') || '').replace('#cite-', '')) - 1]
    if (item) onCitationClick(parseTimeToSeconds(item.start ?? item.at))
  }

  const loginPath = `/u/login?next=${encodeURIComponent(`/${sourceType}/${sourceId}?tab=qa`)}`

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <div className="space-y-5 px-1 py-4">
            <div className="flex items-center gap-2 font-serif text-2xl font-semibold leading-tight tracking-tight text-foreground">
              <MessageSquare className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>Ask this source</span>
            </div>
            {starters.length > 0 && (
              <div className="space-y-2" aria-label="Suggested questions">
                <div className="flex flex-col gap-1.5">
                  {starters.map((q, i) => (
                    <button
                      key={i}
                      type="button"
                      disabled={isBusy}
                      onClick={() => void submitQuestion(q)}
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
                onClick={() => {
                  reset()
                  setMessages([])
                }}
                className="h-9 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear</span>
              </Button>
            </div>

            {messages.map((msg, index) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[88%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2.5 text-sm leading-relaxed text-primary-foreground shadow-sm">
                      {msg.content}
                    </div>
                  </div>
                )
              }
              const list = msg.sources ?? []
              return (
                <div key={msg.id} className="space-y-3 px-1 py-2">
                  {msg.content ? (
                    <div
                      onClick={(e) => handleCiteClick(e, list)}
                      className="[&_a[href^='#cite-']]:mx-0.5 [&_a[href^='#cite-']]:inline-flex [&_a[href^='#cite-']]:items-center [&_a[href^='#cite-']]:rounded [&_a[href^='#cite-']]:bg-primary/10 [&_a[href^='#cite-']]:px-1 [&_a[href^='#cite-']]:font-mono [&_a[href^='#cite-']]:text-[11px] [&_a[href^='#cite-']]:font-semibold [&_a[href^='#cite-']]:text-primary [&_a[href^='#cite-']]:no-underline hover:[&_a[href^='#cite-']]:bg-primary/20"
                    >
                      <MarkdownRenderer
                        content={linkifyCitations(msg.content, list.length)}
                        className="prose-sm leading-relaxed prose-p:my-2 prose-ul:my-2"
                      />
                    </div>
                  ) : msg.isStreaming ? (
                    <div className="flex items-center gap-2 py-1 text-xs text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                      <span>Searching transcript…</span>
                    </div>
                  ) : null}

                  {msg.error && (
                    <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                      <p className="font-medium">{msg.error}</p>
                      {msg.requiresAuth && (
                        <Button asChild size="sm" variant="outline" className="mt-2 h-7 text-xs">
                          <Link href={loginPath}>Sign in to continue</Link>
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
                            onClick={() => onCitationClick(secs)}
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

                  {!msg.isStreaming && (msg.content || msg.error) && (
                    <div className="flex items-center gap-1 pt-0.5">
                      {msg.content && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleCopy(msg)}
                          className="h-9 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                        >
                          {copiedId === msg.id ? (
                            <Check className="h-3 w-3 text-primary" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => {
                          const question = messages[index - 1]
                          if (question?.role === 'user') void submitQuestion(question.content)
                        }}
                        className="h-9 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Retry</span>
                      </Button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submitQuestion(input)
        }}
        className="border-t border-border bg-card/60 p-3"
      >
        <div className="relative flex items-end gap-2">
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                void submitQuestion(input)
              }
            }}
            placeholder="Ask a question…"
            aria-label="Ask a question about this source"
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
              onClick={() => {
                abort()
                fallback.current?.abort()
                fallback.current = null
                setIsRestLoading(false)
                setMessages((p) =>
                  p.map((m) =>
                    m.isStreaming ? { ...m, isStreaming: false, content: m.content || 'Stopped.' } : m,
                  ),
                )
              }}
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
    </div>
  )
}

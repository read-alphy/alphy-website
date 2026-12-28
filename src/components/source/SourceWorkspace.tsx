'use client'

import * as React from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useSearchParams } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  BookOpen,
  FileSearch,
  Loader2,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Sparkles,
} from 'lucide-react'

import { AuthorizationGate } from '@/components/shared/AuthorizationGate'
import { ServiceUnavailableState } from '@/components/shared/ServiceUnavailableState'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api/client'
import { getSourceDetail, getSourceMedia, requestSourceTranslation } from '@/lib/api/endpoints'
import { API_URL } from '@/lib/config'
import { formatSeconds, parseTimeToSeconds } from '@/lib/format-timestamp'
import { getLanguageName } from '@/lib/languages'
import { parseTranscriptSegments } from '@/lib/parse-transcript'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'
import { type SourceDetail, type SourceType, type SummaryItem } from '@/types/api'

import { type MediaSeekRequest } from './MediaPlayerDock'
import { QAView } from './QAView'
import { SourceHeader } from './SourceHeader'
import { SourceSkeleton } from './SourceSkeleton'
import { SummaryView } from './SummaryView'
import {
  type ReadingFontSize,
  type TranscriptScrollRequest,
  TranscriptSelectionMenu,
  TranscriptView,
} from './TranscriptView'

const MediaPlayerDock = dynamic(
  () => import('./MediaPlayerDock').then((m) => m.MediaPlayerDock),
  { ssr: false },
)

const loadPlaygroundView = () => import('./PlaygroundView').then((m) => m.PlaygroundView)

const PlaygroundView = dynamic(loadPlaygroundView, {
  ssr: false,
  loading: () => (
    <p role="status" className="p-4 text-sm text-muted-foreground">
      Loading Studio…
    </p>
  ),
})

function navigateTabs(event: React.KeyboardEvent<HTMLDivElement>) {
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role=tab]'))
  const index = tabs.indexOf(event.target as HTMLButtonElement)
  if (index < 0) return
  const target = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: tabs.length - 1 }[
    event.key
  ]
  if (target === undefined) return
  event.preventDefault()
  const next = tabs[(tabs.length + target) % tabs.length]
  next.focus()
  next.click()
}

export interface SourceWorkspaceProps {
  sourceType: SourceType
  sourceId: string
  initialSource: SourceDetail | null
  ssrAuthRequired?: boolean
  ssrError?: string | null
}

type InteractiveTab = 'qa' | 'playground'
type MobilePane = 'read' | 'qa' | 'studio'
type TimeSubscriber = (seconds: number | null) => void

const POLL_DELAYS_MS = [2000, 3000, 5000, 10000] as const

const isPlayable = () => true
const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ block: 'start' })

function selectDefaultLang(source: SourceDetail | null): string {
  const list = source?.summaries ?? []
  if (!list.length) return source?.lang || 'en'
  const pref = source?.lang?.toLowerCase()
  return (
    (pref && list.find((s) => s.lang.toLowerCase() === pref)?.lang) ||
    list.find((s) => s.lang.toLowerCase() === 'en')?.lang ||
    list[0].lang
  )
}

function getSummaryForLang(source: SourceDetail | null, lang: string): SummaryItem | null {
  const list = source?.summaries
  if (!list?.length) return null
  return list.find((s) => s.lang.toLowerCase() === lang.toLowerCase()) ?? list[0]
}

function isSourceProcessing(
  source: SourceDetail | null,
  activeLang: string,
  pendingLang: string | null,
): boolean {
  if (!source || source.status === 'failed') return false
  if (pendingLang) {
    const target = source.summaries?.find((s) => s.lang.toLowerCase() === pendingLang.toLowerCase())
    if (!target || target.complete === false) return true
  }
  if (source.status === 'queued' || source.status === 'transcribing' || source.status === 'summarizing')
    return true
  return source.complete === false || getSummaryForLang(source, activeLang)?.complete === false
}

const PROCESSING_LABELS: Record<string, string> = {
  queued: 'Queued for processing…',
  transcribing: 'Transcribing audio…',
  summarizing: 'Writing summary and takeaways…',
}

const FONT_OPTIONS = [
  { id: 'sm', label: 'A−', aria: 'Small text' },
  { id: 'md', label: 'A', aria: 'Default text' },
  { id: 'lg', label: 'A+', aria: 'Large text' },
] as const

const TAB_CLS = (active: boolean) =>
  cn(
    'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium transition-colors',
    active ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground',
  )

export function SourceWorkspace({
  sourceType,
  sourceId,
  initialSource,
  ssrAuthRequired = false,
  ssrError = null,
}: SourceWorkspaceProps) {
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const { user, isAuthReady } = useAuth()
  const { toast } = useToast()

  const playable = isPlayable()

  const [activeLang, setActiveLang] = React.useState(() => selectDefaultLang(initialSource))
  const [pendingLang, setPendingLang] = React.useState<string | null>(null)
  const [fontSize, setFontSize] = React.useState<ReadingFontSize>('md')
  const [interactiveTab, setInteractiveTab] = React.useState<InteractiveTab>('qa')
  const [mobilePane, setMobilePane] = React.useState<MobilePane>('read')
  const [rightCollapsed, setRightCollapsed] = React.useState(false)

  const [hasOpenedPlayer, setHasOpenedPlayer] = React.useState(
    () => playable && parseTimeToSeconds(searchParams.get('t')) !== null,
  )
  const [isPlayerOpen, setIsPlayerOpen] = React.useState(false)
  const [playerStartSeconds, setPlayerStartSeconds] = React.useState(0)
  const [seekRequest, setSeekRequest] = React.useState<MediaSeekRequest | null>(null)
  const [scrollRequest, setScrollRequest] = React.useState<TranscriptScrollRequest | null>(null)
  const [qaPrefill, setQaPrefill] = React.useState<{ text: string; nonce: number } | null>(null)
  const [studioPrefill, setStudioPrefill] = React.useState<{ prompt: string; nonce: number } | null>(
    null,
  )
  const [studioOpened, setStudioOpened] = React.useState(false)

  // Playback time store: 1s player ticks update a ref & targeted subscribers without re-rendering workspace
  const currentTimeRef = React.useRef<number | null>(null)
  const timeListenersRef = React.useRef<Set<TimeSubscriber>>(new Set())

  const getCurrentTime = React.useCallback(() => currentTimeRef.current, [])

  const subscribeTime = React.useCallback((listener: TimeSubscriber) => {
    timeListenersRef.current.add(listener)
    return () => {
      timeListenersRef.current.delete(listener)
    }
  }, [])

  const publishTime = React.useCallback((seconds: number | null) => {
    if (currentTimeRef.current === seconds) return
    currentTimeRef.current = seconds
    for (const listener of timeListenersRef.current) {
      listener(seconds)
    }
  }, [])

  const progressRef = React.useRef<HTMLDivElement>(null)
  const readPaneRef = React.useRef<HTMLDivElement | null>(null)
  const selectionAreaRef = React.useRef<HTMLDivElement | null>(null)
  const nonceRef = React.useRef(0)
  const appliedParamsRef = React.useRef<string | null>(null)
  const pollBaseCountRef = React.useRef<number | null>(null)
  const nextNonce = () => ++nonceRef.current

  const queryKey = React.useMemo(
    () => ['source', sourceType, sourceId, user?.uid ?? 'anon'] as const,
    [sourceId, sourceType, user?.uid],
  )

  const sourceQuery = useQuery<SourceDetail>({
    queryKey,
    queryFn: ({ signal }) => getSourceDetail(sourceType, sourceId, { signal }),
    enabled: (query) =>
      sourceType === 'up' || ssrAuthRequired
        ? isAuthReady && Boolean(user)
        : !ssrError || Boolean(query.state.data),
    initialData: initialSource ?? undefined,
    staleTime: 30_000,
    retry: false,
    refetchInterval: (q) => {
      if (!q.state.data || !isSourceProcessing(q.state.data, activeLang, pendingLang)) {
        pollBaseCountRef.current = null
        return false
      }
      if (pollBaseCountRef.current === null) {
        pollBaseCountRef.current = q.state.dataUpdateCount
      }
      const step = Math.max(0, q.state.dataUpdateCount - pollBaseCountRef.current)
      return POLL_DELAYS_MS[Math.min(step, POLL_DELAYS_MS.length - 1)]
    },
  })

  const source = sourceQuery.data ?? initialSource
  const isAudioType =
    sourceType === 'ap' || sourceType === 'sp' || sourceType === 'x' || sourceType === 'up'
  const mediaQuery = useQuery({
    queryKey: ['source-media', sourceType, sourceId, user?.uid ?? 'anon'],
    queryFn: ({ signal }) => getSourceMedia(sourceType, sourceId, { signal }),
    enabled: Boolean(source && isAudioType && hasOpenedPlayer && !source.media_url),
    staleTime: 10 * 60_000,
    retry: false,
  })
  const rawMediaUrl = source?.media_url ?? mediaQuery.data?.media_url ?? null
  const resolvedMediaUrl = rawMediaUrl
    ? rawMediaUrl.startsWith('/')
      ? `${API_URL}${rawMediaUrl}`
      : rawMediaUrl
    : null

  React.useEffect(() => {
    const summaries = source?.summaries
    if (!summaries?.length) return
    if (pendingLang) {
      const done = summaries.find((s) => s.lang.toLowerCase() === pendingLang.toLowerCase())
      if (done && done.complete !== false) setPendingLang(null)
    } else if (!summaries.some((s) => s.lang.toLowerCase() === activeLang.toLowerCase())) {
      setActiveLang(selectDefaultLang(source))
    }
  }, [activeLang, pendingLang, source])

  const activeSummary = React.useMemo(
    () => getSummaryForLang(source, activeLang),
    [activeLang, source],
  )
  const segments = React.useMemo(
    () => parseTranscriptSegments(source?.transcript),
    [source?.transcript],
  )
  const processing = isSourceProcessing(source, activeLang, pendingLang)

  const preloadStudio = React.useCallback(() => {
    void loadPlaygroundView()
  }, [])

  React.useEffect(() => {
    if (studioOpened || !source) return
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(() => void loadPlaygroundView(), { timeout: 2500 })
      return () => w.cancelIdleCallback?.(id)
    }
    const id = window.setTimeout(() => void loadPlaygroundView(), 1500)
    return () => window.clearTimeout(id)
  }, [studioOpened, source])

  const selectPanel = React.useCallback((tab: InteractiveTab) => {
    if (tab === 'playground') setStudioOpened(true)
    setInteractiveTab(tab)
  }, [])

  const openPanel = React.useCallback(
    (tab: InteractiveTab) => {
      selectPanel(tab)
      setMobilePane(tab === 'qa' ? 'qa' : 'studio')
      setRightCollapsed(false)
    },
    [selectPanel],
  )

  React.useEffect(() => {
    const params = searchParams.toString()
    if (!source || appliedParamsRef.current === params) return
    appliedParamsRef.current = params
    const tab = searchParams.get('tab')?.toLowerCase()
    if (tab === 'qa' || tab === 'playground') {
      openPanel(tab)
    } else if (tab === 'transcript' || tab === 'summary') {
      setMobilePane('read')
      requestAnimationFrame(() => scrollToId(`source-${tab}-section`))
    }
    const parsedT = parseTimeToSeconds(searchParams.get('t'))
    if (parsedT !== null) {
      const nonce = nextNonce()
      publishTime(parsedT)
      setScrollRequest({ seconds: parsedT, nonce })
      if (playable) {
        setPlayerStartSeconds(parsedT)
        setHasOpenedPlayer(true)
        setIsPlayerOpen(true)
        setSeekRequest({ seconds: parsedT, nonce })
      }
    }
  }, [openPanel, playable, publishTime, searchParams, source])

  React.useEffect(() => {
    const pane = readPaneRef.current
    const content = selectionAreaRef.current
    if (!pane || !content) return
    const update = () => {
      const max = pane.scrollHeight - pane.clientHeight
      const fraction = max > 0 ? Math.min(1, Math.max(0, pane.scrollTop / max)) : 0
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${fraction})`
    }
    const observer = new ResizeObserver(update)
    observer.observe(pane)
    observer.observe(content)
    pane.addEventListener('scroll', update, { passive: true })
    return () => {
      observer.disconnect()
      pane.removeEventListener('scroll', update)
    }
  }, [source])

  const seekTo = React.useCallback(
    (seconds: number, scrollTranscript = false) => {
      const sec = Math.max(0, Math.floor(seconds))
      const nonce = nextNonce()
      publishTime(sec)
      if (scrollTranscript) {
        setMobilePane('read')
        setScrollRequest({ seconds: sec, nonce })
      }
      if (playable) {
        setPlayerStartSeconds(sec)
        setHasOpenedPlayer(true)
        setIsPlayerOpen(true)
        setSeekRequest({ seconds: sec, nonce })
      }
    },
    [playable, publishTime],
  )

  const togglePlayer = React.useCallback(() => {
    setIsPlayerOpen((prev) => {
      const next = !prev
      if (next) {
        setPlayerStartSeconds(currentTimeRef.current ?? 0)
        setHasOpenedPlayer(true)
      }
      return next
    })
  }, [])

  const requestTranslation = async (langCode: string) => {
    const item = await requestSourceTranslation(sourceType, sourceId, langCode)
    setActiveLang(langCode)
    setPendingLang(item.complete === false ? langCode : null)
    queryClient.setQueryData<SourceDetail | undefined>(queryKey, (prev) =>
      prev
        ? {
            ...prev,
            summaries: [
              ...(prev.summaries ?? []).filter(
                (s) => s.lang.toLowerCase() !== langCode.toLowerCase(),
              ),
              item,
            ],
          }
        : prev,
    )
    if (item.complete === false) {
      void sourceQuery.refetch()
    }
  }

  const copyQuoteLink = async (quote: string, ts: number | null) => {
    if (typeof window === 'undefined') return
    const base = `${window.location.origin}/${sourceType}/${sourceId}`
    try {
      await navigator.clipboard.writeText(
        `"${quote}"\n${ts !== null ? `${base}?t=${Math.max(0, Math.floor(ts))}` : base}`,
      )
      toast({
        title: ts !== null ? `Quote & link copied (${formatSeconds(ts)})` : 'Quote & link copied',
        variant: 'success',
      })
    } catch {
      toast({ title: 'Could not copy quote link', variant: 'destructive' })
    }
  }

  const nextPath = `/${sourceType}/${sourceId}`

  if (sourceType === 'up' || ssrAuthRequired) {
    if (!isAuthReady) return <SourceSkeleton />
    if (!user)
      return (
        <div className="px-4 py-12 sm:px-6">
          <AuthorizationGate mode="auth-required" nextPath={nextPath} />
        </div>
      )
  }

  if (!source) {
    const err = sourceQuery.error
    if (err instanceof ApiError && err.isNotFound) {
      return (
        <div className="mx-auto flex max-w-lg flex-col items-center gap-4 px-4 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <FileSearch className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-foreground">
              Source not found
            </h1>
            <p className="text-sm text-muted-foreground">
              This source may have been removed or its URL may be incorrect.
            </p>
          </div>
          <Button asChild className="mt-1">
            <Link href="/explore">Explore public sources</Link>
          </Button>
        </div>
      )
    }
    if (err instanceof ApiError && err.isUnauthorized) {
      return (
        <div className="px-4 py-12 sm:px-6">
          <AuthorizationGate mode={user ? 'forbidden' : 'auth-required'} nextPath={nextPath} />
        </div>
      )
    }
    if (ssrError || (err instanceof ApiError && err.isServerOrNetworkError) || sourceQuery.isError) {
      return (
        <div className="px-4 py-12 sm:px-6">
          <ServiceUnavailableState
            detail={
              err instanceof Error
                ? err.message
                : ssrError || 'Unable to load this source right now.'
            }
            onRetry={() => {
              void sourceQuery.refetch()
            }}
            isRetrying={sourceQuery.isFetching}
          />
        </div>
      )
    }
    return <SourceSkeleton />
  }

  const displayTitle = source.title?.trim() || 'Untitled Source'

  return (
    <div
      className={cn(
        'relative grid h-[calc(100dvh-3.5rem)] grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_minmax(0,1fr)] overflow-hidden [overflow-wrap:anywhere] lg:h-dvh lg:grid-rows-[auto_minmax(0,1fr)]',
        !rightCollapsed && 'lg:grid-cols-[minmax(0,1fr)_clamp(340px,32vw,480px)]',
      )}
    >
      <div
        aria-hidden="true"
        ref={progressRef}
        className="pointer-events-none absolute inset-x-0 top-0 z-30 h-0.5 origin-left scale-x-0 bg-primary"
      />
      <div className="row-start-1 border-b border-border bg-background px-3 py-2 lg:hidden">
        <div
          role="tablist"
          onKeyDown={navigateTabs}
          aria-label="Workspace views"
          className="grid grid-cols-3 rounded-lg bg-muted p-1"
        >
          {(
            [
              { id: 'read', label: 'Read', Icon: BookOpen, tab: null },
              { id: 'qa', label: 'Q&A', Icon: MessageSquare, tab: 'qa' },
              { id: 'studio', label: 'Studio', Icon: Sparkles, tab: 'playground' },
            ] as const
          ).map(({ id, label, Icon, tab }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mobilePane === id}
              tabIndex={mobilePane === id ? 0 : -1}
              aria-controls={`panel-${id}`}
              onMouseEnter={tab === 'playground' ? preloadStudio : undefined}
              onFocus={tab === 'playground' ? preloadStudio : undefined}
              onClick={() => (tab ? openPanel(tab) : setMobilePane(id))}
              className={TAB_CLS(mobilePane === id)}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <section
        id="panel-read"
        aria-label="Reader"
        tabIndex={0}
        ref={readPaneRef}
        className={cn(
          'col-start-1 row-start-3 min-h-0 min-w-0 overflow-y-auto focus-visible:outline-offset-[-2px]',
          rightCollapsed ? 'lg:row-start-2' : 'lg:row-span-2 lg:row-start-1',
          mobilePane !== 'read' && 'hidden lg:block',
        )}
      >
        <div
          ref={selectionAreaRef}
          className="mx-auto w-full max-w-[min(68ch,48rem)] px-5 pb-16 pt-6 sm:px-7 lg:pt-10 xl:px-8"
        >
          {rightCollapsed && (
            <div className="mb-4 hidden justify-end lg:flex">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRightCollapsed(false)}
                className="h-8 gap-1.5 text-xs"
              >
                <PanelRightOpen className="h-3.5 w-3.5" />
                <span>Show tools</span>
              </Button>
            </div>
          )}

          {processing && (
            <div
              role="status"
              className="mb-6 flex items-center gap-2.5 rounded-xl border border-primary/25 bg-primary/[0.06] px-4 py-3 text-sm text-foreground"
            >
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
              <span className="font-medium">
                {pendingLang
                  ? `Translating summary to ${getLanguageName(pendingLang)}…`
                  : (PROCESSING_LABELS[source.status ?? ''] ?? 'Processing source…')}
              </span>
            </div>
          )}

          {source.status === 'failed' && (
            <div
              role="alert"
              className="mb-6 flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-0.5">
                <p className="font-semibold">Processing failed</p>
                {source.error_message && (
                  <p className="text-xs opacity-90">{source.error_message}</p>
                )}
              </div>
            </div>
          )}

          <SourceHeader
            source={source}
            activeSummary={activeSummary}
            activeLang={activeLang}
            pendingLang={pendingLang}
            segments={segments}
            getCurrentTime={getCurrentTime}
            isPlayerOpen={isPlayerOpen}
            isPlayable={playable}
            onLanguageChange={setActiveLang}
            onRequestTranslation={requestTranslation}
            onTogglePlayer={togglePlayer}
            onVisibilityUpdated={(is_public) =>
              queryClient.setQueryData<SourceDetail | undefined>(queryKey, (p) =>
                p ? { ...p, is_public } : p,
              )
            }
          />

          <nav
            aria-label="Document sections"
            className="flex flex-wrap items-center gap-2 border-b pb-2 text-[13px] font-medium text-muted-foreground sm:gap-4 sm:text-sm"
          >
            <button
              type="button"
              onClick={() => scrollToId('source-summary-section')}
              className="h-10 transition-colors hover:text-primary"
            >
              Summary
            </button>
            <span aria-hidden="true" className="text-border">
              /
            </span>
            <button
              type="button"
              onClick={() => scrollToId('source-transcript-section')}
              className="h-10 transition-colors hover:text-primary"
            >
              Transcript{segments.length > 0 ? ` (${segments.length})` : ''}
            </button>
            <div
              role="group"
              aria-label="Reading text size"
              className="ml-auto inline-flex h-10 items-center rounded-md border border-input bg-background p-0.5"
            >
              {FONT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-label={opt.label + ' · ' + opt.aria}
                  aria-pressed={fontSize === opt.id}
                  onClick={() => setFontSize(opt.id)}
                  className={cn(
                    'h-8 min-w-8 rounded px-1.5 text-xs font-medium transition-colors',
                    fontSize === opt.id
                      ? 'bg-secondary text-secondary-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </nav>

          <div id="source-summary-section" className="scroll-mt-2 pt-6">
            <SummaryView
              summary={activeSummary}
              getCurrentTime={getCurrentTime}
              subscribeTime={subscribeTime}
              fontSize={fontSize}
              isProcessing={processing}
              onSeek={seekTo}
            />
          </div>

          <div id="source-transcript-section" className="mt-12 scroll-mt-2 border-t border-border pt-8">
            <div className="mb-4 flex items-baseline justify-between gap-2">
              <h2 className="font-serif text-xl font-semibold tracking-tight text-foreground">
                Transcript
              </h2>
              {segments.length > 0 && (
                <span className="text-xs tabular-nums text-muted-foreground">
                  {segments.length} segments
                </span>
              )}
            </div>
            <TranscriptView
              segments={segments}
              getCurrentTime={getCurrentTime}
              subscribeTime={subscribeTime}
              fontSize={fontSize}
              isProcessing={processing}
              scrollRequest={scrollRequest}
              onSeek={seekTo}
            />
          </div>
        </div>

        <TranscriptSelectionMenu
          containerRef={selectionAreaRef}
          scrollContainerRef={readPaneRef}
          onAskAI={(quote) => {
            openPanel('qa')
            setQaPrefill({
              text: `"${quote}"\n\nCan you explain this in detail?`,
              nonce: nextNonce(),
            })
          }}
          onCreateWithQuote={(quote) => {
            openPanel('playground')
            setStudioPrefill({
              prompt: `Using this excerpt from the source, write a concise, engaging post:\n\n"${quote}"`,
              nonce: nextNonce(),
            })
          }}
          onCopyLink={(q, ts) => void copyQuoteLink(q, ts)}
        />
      </section>

      <aside
        aria-label="Q&A and Content Studio"
        className={cn(
          'col-start-1 row-start-3 min-h-0 min-w-0 flex-col bg-card/40 lg:col-start-2 lg:row-start-2 lg:border-l',
          mobilePane !== 'read' ? 'flex' : 'hidden',
          rightCollapsed ? 'lg:hidden' : 'lg:flex',
        )}
      >
        <div className="hidden items-center justify-between gap-2 border-b border-border px-3 py-2.5 lg:flex">
          <div
            role="tablist"
            onKeyDown={navigateTabs}
            aria-label="Interactive workspace"
            className="grid flex-1 grid-cols-2 rounded-lg bg-muted p-1"
          >
            {(
              [
                { id: 'qa', label: 'Q&A', Icon: MessageSquare },
                { id: 'playground', label: 'Studio', Icon: Sparkles },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={interactiveTab === id}
                tabIndex={interactiveTab === id ? 0 : -1}
                aria-controls={id === 'qa' ? 'panel-qa' : 'panel-studio'}
                onMouseEnter={id === 'playground' ? preloadStudio : undefined}
                onFocus={id === 'playground' ? preloadStudio : undefined}
                onClick={() => {
                  selectPanel(id)
                  if (mobilePane !== 'read') setMobilePane(id === 'qa' ? 'qa' : 'studio')
                }}
                className={TAB_CLS(interactiveTab === id)}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setRightCollapsed(true)}
            aria-label="Collapse interactive panel"
            className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
          >
            <PanelRightClose className="h-4 w-4" />
          </Button>
        </div>

        <div
          id="panel-qa"
          role="tabpanel"
          aria-label="Q&A"
          className={cn('min-h-0 flex-1 flex-col', interactiveTab === 'qa' ? 'flex' : 'hidden')}
        >
          <QAView
            sourceType={sourceType}
            sourceId={sourceId}
            summary={activeSummary}
            prefillRequest={qaPrefill}
            onCitationClick={(s) => {
              if (s !== null) seekTo(s, true)
            }}
          />
        </div>
        <div
          id="panel-studio"
          role="tabpanel"
          aria-label="Studio"
          className={cn(
            'min-h-0 flex-1 flex-col',
            interactiveTab === 'playground' ? 'flex' : 'hidden',
          )}
        >
          {studioOpened && (
            <PlaygroundView
              sourceType={sourceType}
              sourceId={sourceId}
              sourceTitle={displayTitle}
              activeLang={activeLang}
              prefillRequest={studioPrefill}
            />
          )}
        </div>
      </aside>

      {hasOpenedPlayer && (
        <MediaPlayerDock
          sourceType={sourceType}
          sourceId={sourceId}
          title={displayTitle}
          mediaUrl={resolvedMediaUrl}
          mediaLoading={isAudioType && !resolvedMediaUrl && mediaQuery.isFetching}
          fullWidth={rightCollapsed}
          isOpen={isPlayerOpen}
          initialStartSeconds={playerStartSeconds}
          seekRequest={seekRequest}
          onClose={() => setIsPlayerOpen(false)}
          onTimeChange={publishTime}
        />
      )}
    </div>
  )
}

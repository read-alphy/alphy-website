'use client'

import * as React from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useSearchParams } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, FileSearch, Loader2, PanelRightClose, Play } from 'lucide-react'

import { AuthorizationGate } from '@/components/shared/AuthorizationGate'
import { ServiceUnavailableState } from '@/components/shared/ServiceUnavailableState'
import { Cover } from '@/components/shared/Cover'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api/client'
import { getSourceDetail, getSourceMedia, requestSourceTranslation } from '@/lib/api/endpoints'
import { API_URL } from '@/lib/config'
import { formatSeconds, parseTimeToSeconds } from '@/lib/format-timestamp'
import { getLanguageName } from '@/lib/languages'
import { getThumbnailUrl, isVideoSource } from '@/lib/media-url'
import { parseTranscriptSegments } from '@/lib/parse-transcript'
import { cn } from '@/lib/utils'
import { useAuthSession } from '@/providers/auth-provider'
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

const loadMediaPlayerDock = () => import('./MediaPlayerDock').then((m) => m.MediaPlayerDock)

const MediaPlayerDock = dynamic(loadMediaPlayerDock, { ssr: false })

let ytPreconnected = false
function preconnectYouTube() {
  if (ytPreconnected || typeof document === 'undefined') return
  ytPreconnected = true
  const link = document.createElement('link')
  link.rel = 'preconnect'
  link.href = 'https://www.youtube.com'
  document.head.appendChild(link)
}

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

const TAB_CLS =
  '-mb-px border-b-2 border-transparent text-muted-foreground transition-colors hover:text-foreground aria-selected:border-foreground aria-selected:text-foreground'

export function SourceWorkspace({
  sourceType,
  sourceId,
  initialSource,
  ssrAuthRequired = false,
  ssrError = null,
}: SourceWorkspaceProps) {
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const { user, isAuthReady } = useAuthSession()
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

  const rootRef = React.useRef<HTMLDivElement>(null)
  const dockRef = React.useRef<HTMLDivElement>(null)
  const readScrollRef = React.useRef(0)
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
    staleTime: (q) =>
      isSourceProcessing(q.state.data ?? null, activeLang, pendingLang) ? 0 : 5 * 60_000,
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

  const preloadPlayer = React.useCallback(() => {
    void loadMediaPlayerDock()
    if (sourceType === 'yt') preconnectYouTube()
  }, [sourceType])

  React.useEffect(() => {
    if (!source) return
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    const warm = () => {
      void loadMediaPlayerDock()
      if (!studioOpened) void loadPlaygroundView()
    }
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(warm, { timeout: 2500 })
      return () => w.cancelIdleCallback?.(id)
    }
    const id = window.setTimeout(warm, 1500)
    return () => window.clearTimeout(id)
  }, [studioOpened, source])

  // Tools start at the top of the page. Reading resumes where the person left it.
  const showMobilePane = React.useCallback((pane: MobilePane, resume = true) => {
    setMobilePane((prev) => {
      if (prev === pane || window.innerWidth >= 1024) return pane
      if (prev === 'read') readScrollRef.current = window.scrollY
      const top = pane === 'read' ? readScrollRef.current : 0
      if (pane !== 'read' || resume) {
        requestAnimationFrame(() => window.scrollTo({ top, behavior: 'instant' }))
      }
      return pane
    })
  }, [])

  const selectPanel = React.useCallback((tab: InteractiveTab) => {
    if (tab === 'playground') setStudioOpened(true)
    setInteractiveTab(tab)
  }, [])

  const openPanel = React.useCallback(
    (tab: InteractiveTab) => {
      selectPanel(tab)
      showMobilePane(tab === 'qa' ? 'qa' : 'studio')
      setRightCollapsed(false)
    },
    [selectPanel, showMobilePane],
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

  // Sticky parts below the player need its height on small screens.
  React.useEffect(() => {
    const root = rootRef.current
    const dock = dockRef.current
    if (!root || !dock) return
    const observer = new ResizeObserver(() =>
      root.style.setProperty('--player-h', `${dock.offsetHeight}px`),
    )
    observer.observe(dock)
    return () => observer.disconnect()
  }, [source])

  const seekTo = React.useCallback(
    (seconds: number, scrollTranscript = false) => {
      const sec = Math.max(0, Math.floor(seconds))
      const nonce = nextNonce()
      publishTime(sec)
      if (scrollTranscript) {
        showMobilePane('read', false)
        setScrollRequest({ seconds: sec, nonce })
      }
      if (playable) {
        setPlayerStartSeconds(sec)
        setHasOpenedPlayer(true)
        setIsPlayerOpen(true)
        setSeekRequest({ seconds: sec, nonce })
      }
    },
    [playable, publishTime, showMobilePane],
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

  const handleCitationClick = React.useCallback(
    (s: number | null) => {
      if (s !== null) seekTo(s, true)
    },
    [seekTo],
  )

  const handleVisibilityUpdated = React.useCallback(
    (is_public: boolean) => {
      queryClient.setQueryData<SourceDetail | undefined>(queryKey, (p) =>
        p ? { ...p, is_public } : p,
      )
    },
    [queryClient, queryKey],
  )

  const requestTranslation = React.useCallback(
    async (langCode: string) => {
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
        void queryClient.invalidateQueries({ queryKey })
      }
    },
    [queryClient, queryKey, sourceId, sourceType],
  )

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
            <h1 className="text-2xl text-foreground">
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

  const poster =
    sourceType === 'yt' || (isVideoSource(sourceType) && source.thumbnail)
      ? getThumbnailUrl(sourceType, sourceId, source.thumbnail)
      : null

  return (
    <div
      ref={rootRef}
      className={cn(
        'page flex flex-col [--reader-top:calc(var(--header-h)+3.5rem+var(--player-h,0px))] [overflow-wrap:anywhere] lg:pb-32 lg:[--reader-top:var(--header-h)]',
        rightCollapsed
          ? 'lg:block'
          : 'lg:grid lg:grid-cols-[minmax(0,8fr)_minmax(21rem,4fr)] lg:gap-x-12 xl:gap-x-16',
      )}
    >
      <div className="sticky top-[var(--header-h)] z-30 -mx-5 flex h-14 items-stretch border-b border-border bg-background px-5 sm:-mx-8 sm:px-8 lg:hidden">
        <div
          role="tablist"
          onKeyDown={navigateTabs}
          aria-label="Workspace views"
          className="flex gap-6"
        >
          {(
            [
              { id: 'read', label: 'Read', tab: null },
              { id: 'qa', label: 'Q&A', tab: 'qa' },
              { id: 'studio', label: 'Studio', tab: 'playground' },
            ] as const
          ).map(({ id, label, tab }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mobilePane === id}
              tabIndex={mobilePane === id ? 0 : -1}
              aria-controls={`panel-${id}`}
              onMouseEnter={tab === 'playground' ? preloadStudio : undefined}
              onFocus={tab === 'playground' ? preloadStudio : undefined}
              onClick={() => (tab ? openPanel(tab) : showMobilePane(id))}
              className={TAB_CLS}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <section
        id="panel-read"
        aria-label="Reader"
        className={cn(
          'order-2 min-w-0 lg:order-none',
          rightCollapsed && 'mx-auto max-w-[52rem]',
          mobilePane !== 'read' && 'hidden lg:block',
        )}
      >
        <div ref={selectionAreaRef} className="w-full pb-16 pt-6 lg:pt-7">
          <div className="mb-8 flex min-h-9 items-center justify-between lg:mb-9">
            <Link
              href="/explore"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              ← Explore
            </Link>
            {rightCollapsed && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setRightCollapsed(false)}
                className="hidden lg:inline-flex"
              >
                Show tools
              </Button>
            )}
          </div>

          {processing && (
            <div
              role="status"
              className="mb-6 flex items-center gap-2.5 rounded-xl border border-primary/25 bg-primary/[0.06] px-4 py-3 text-sm text-foreground"
            >
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
              <span>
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
                <p>Processing failed</p>
                {source.error_message && (
                  <p className="text-sm opacity-90">{source.error_message}</p>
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
            onPreloadPlayer={preloadPlayer}
            onVisibilityUpdated={handleVisibilityUpdated}
          />

          <nav
            aria-label="Document sections"
            className="mb-6 flex flex-wrap items-center gap-6 border-b text-muted-foreground"
          >
            <button
              type="button"
              onClick={() => scrollToId('source-summary-section')}
              className="h-11 transition-colors hover:text-foreground"
            >
              Summary
            </button>
            <button
              type="button"
              onClick={() => scrollToId('source-transcript-section')}
              className="h-11 transition-colors hover:text-foreground"
            >
              Transcript{segments.length > 0 ? ` (${segments.length})` : ''}
            </button>
            <div
              role="group"
              aria-label="Reading text size"
              className="ml-auto inline-flex h-10 items-center"
            >
              {FONT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-label={opt.label + ' · ' + opt.aria}
                  aria-pressed={fontSize === opt.id}
                  onClick={() => setFontSize(opt.id)}
                  className={cn(
                    'h-8 min-w-8 rounded-md px-1.5 text-sm transition-colors',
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

          <div id="source-summary-section" className="scroll-mt-[calc(var(--reader-top)-var(--header-h))]">
            <SummaryView
              summary={activeSummary}
              getCurrentTime={getCurrentTime}
              subscribeTime={subscribeTime}
              fontSize={fontSize}
              isProcessing={processing}
              onSeek={seekTo}
            />
          </div>

          <div
            id="source-transcript-section"
            className="mt-14 scroll-mt-[calc(var(--reader-top)-var(--header-h))] lg:mt-[4.5rem]"
          >
            <div className="mb-4 flex items-baseline justify-between gap-2">
              <h2 className="h-sec">
                Transcript
              </h2>
              {segments.length > 0 && (
                <span className="text-sm tabular-nums text-muted-foreground">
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

      <div
        className={cn(
          'contents',
          !rightCollapsed &&
            'lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:mt-6 lg:flex lg:h-[calc(100dvh-var(--header-h)-3rem)] lg:min-h-[26rem] lg:flex-col lg:gap-4 lg:self-start',
        )}
      >
      <div
        ref={dockRef}
        className={cn(
          'sticky top-[calc(var(--header-h)+3.5rem)] z-20 order-1 -mx-5 bg-background sm:-mx-8 lg:order-none lg:mx-0 lg:shrink-0',
          rightCollapsed
            ? 'lg:fixed lg:bottom-6 lg:right-6 lg:top-auto lg:w-[24rem] lg:shadow-xl'
            : 'lg:static',
        )}
      >
        {hasOpenedPlayer && (
          <MediaPlayerDock
            sourceType={sourceType}
            sourceId={sourceId}
            title={displayTitle}
            mediaUrl={resolvedMediaUrl}
            mediaLoading={isAudioType && !resolvedMediaUrl && mediaQuery.isFetching}
            isOpen={isPlayerOpen}
            initialStartSeconds={playerStartSeconds}
            seekRequest={seekRequest}
            onClose={() => setIsPlayerOpen(false)}
            onTimeChange={publishTime}
          />
        )}
        {poster && !isPlayerOpen && !rightCollapsed && (
          <button
            type="button"
            onPointerEnter={preloadPlayer}
            onFocus={preloadPlayer}
            onClick={togglePlayer}
            aria-label="Play the recording"
            className="group relative hidden aspect-video max-h-[30dvh] w-full overflow-hidden rounded-xl bg-secondary lg:block"
          >
            <Cover src={poster} seed={sourceId} priority className="size-full object-cover" />
            <span className="absolute inset-0 m-auto grid size-14 place-items-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:scale-105">
              <Play className="size-5 fill-current" aria-hidden="true" />
            </span>
          </button>
        )}
      </div>

      <aside
        aria-label="Q&A and Content Studio"
        className={cn(
          'order-2 h-[max(24rem,calc(100dvh-var(--reader-top)))] min-w-0 flex-col lg:order-none lg:h-auto lg:min-h-0 lg:flex-1 lg:overflow-hidden lg:rounded-xl lg:border lg:border-input',
          mobilePane !== 'read' ? 'flex' : 'hidden',
          rightCollapsed ? 'lg:hidden' : 'lg:flex',
        )}
      >
        <div className="hidden h-14 shrink-0 items-stretch justify-between gap-2 border-b border-border pl-6 pr-2 lg:flex">
          <div
            role="tablist"
            onKeyDown={navigateTabs}
            aria-label="Interactive workspace"
            className="flex gap-6"
          >
            {(
              [
                { id: 'qa', label: 'Q&A' },
                { id: 'playground', label: 'Studio' },
              ] as const
            ).map(({ id, label }) => (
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
                className={TAB_CLS}
              >
                {label}
              </button>
            ))}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setRightCollapsed(true)}
            aria-label="Collapse interactive panel"
            className="self-center text-muted-foreground hover:text-foreground"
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
            onCitationClick={handleCitationClick}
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
      </div>
    </div>
  )
}

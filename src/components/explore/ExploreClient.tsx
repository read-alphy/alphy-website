'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { type InfiniteData, useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, FilterX } from 'lucide-react'

import { ArcCard, CreateArcCard } from '@/components/shared/ArcCard'
import { ArchiveSearch } from '@/components/shared/ArchiveSearch'
import { Cover } from '@/components/shared/Cover'
import { HighlightText } from '@/components/shared/HighlightText'
import { ServiceUnavailableState } from '@/components/shared/ServiceUnavailableState'
import { SourceCard } from '@/components/shared/SourceCard'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApiError } from '@/lib/api/client'
import {
  exploreSourcesQueryKey,
  getPlaylists,
  getSources,
  searchSpokenMoments,
} from '@/lib/api/endpoints'
import { formatSeconds, parseTimeToSeconds } from '@/lib/format-timestamp'
import { getLanguageName, LANGUAGE_CODES } from '@/lib/languages'
import {
  getSourceTypeMeta,
  getThumbnailUrl,
  isValidSourceType,
  isVideoSource,
  parseMediaUrl,
} from '@/lib/media-url'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import {
  type PlaylistShallow,
  type SourceShallow,
  type SourceType,
  type SpokenSearchHit,
  VALID_SOURCE_TYPES,
} from '@/types/api'

const platforms = VALID_SOURCE_TYPES.map((type) => [type, getSourceTypeMeta(type).label])
const languages = Object.entries(LANGUAGE_CODES).sort((a, b) => a[1].localeCompare(b[1]))
const tabs = { sources: 'Summaries', moments: 'Moments', arcs: 'Arcs' }
const limit = 24

const MOMENT_MARK_CLASS =
  'rounded-sm bg-primary/15 px-0.5 font-medium text-foreground dark:bg-primary/25'

export interface EpisodeMomentGroup {
  key: string
  source_type: SourceType
  source_id: string
  title: string | null
  creator_name: string | null
  thumbnail: string | null
  lang: string | null
  hits: SpokenSearchHit[]
}

export interface EpisodeMomentsCardProps {
  group: EpisodeMomentGroup
  query?: string
  className?: string
}

export function groupMomentsBySource(hits: SpokenSearchHit[]): EpisodeMomentGroup[] {
  const grouped = new Map<string, EpisodeMomentGroup>()
  for (const hit of hits) {
    const key = `${hit.source_type}:${hit.source_id}`
    const existing = grouped.get(key)
    if (existing) {
      existing.hits.push(hit)
      if (!existing.title && hit.title) existing.title = hit.title
      if (!existing.creator_name && hit.creator_name) existing.creator_name = hit.creator_name
      if (!existing.thumbnail && hit.thumbnail) existing.thumbnail = hit.thumbnail
      if (!existing.lang && hit.lang) existing.lang = hit.lang
    } else {
      grouped.set(key, {
        key,
        source_type: hit.source_type,
        source_id: hit.source_id,
        title: hit.title,
        creator_name: hit.creator_name,
        thumbnail: hit.thumbnail,
        lang: hit.lang,
        hits: [hit],
      })
    }
  }
  return Array.from(grouped.values())
}

export function EpisodeMomentsCard({ group, query, className }: EpisodeMomentsCardProps) {
  const meta = getSourceTypeMeta(group.source_type)
  const languageLabel = group.lang ? getLanguageName(group.lang) : null
  const isVideo = isVideoSource(group.source_type)
  const baseHref = `/${encodeURIComponent(group.source_type)}/${encodeURIComponent(group.source_id)}`

  const firstStartSecs = parseTimeToSeconds(group.hits[0]?.start)
  const firstSafeStart = firstStartSecs !== null ? Math.floor(firstStartSecs) : 0
  const firstHitHref = `${baseHref}?t=${firstSafeStart}`
  // Point to the exact moment when there is a single match; open the episode when multiple moments are listed below.
  const headerHref = group.hits.length === 1 ? firstHitHref : baseHref

  const explicitThumb = group.thumbnail?.trim() || null
  const coverSrc = isVideo
    ? explicitThumb ||
      (group.source_type === 'yt' ? getThumbnailUrl('yt', group.source_id, null) : null)
    : explicitThumb

  return (
    <article
      className={cn(
        'rounded-2xl border border-border/80 bg-card p-4 transition-colors sm:p-5',
        className,
      )}
    >
      <div className="flex items-start gap-3 sm:gap-4">
        <div
          className={cn(
            'shrink-0 overflow-hidden border border-border/70 bg-muted',
            isVideo ? 'aspect-video w-16 rounded-md sm:w-20' : 'size-11 rounded-lg sm:size-12',
          )}
        >
          <Cover src={coverSrc} seed={group.source_id} className="size-full object-cover" />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span
              className={cn(
                'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-semibold',
                meta.badgeClass,
                group.source_type === 'up' && 'text-emerald-800 dark:text-emerald-300',
              )}
            >
              {meta.label}
            </span>
            {languageLabel && languageLabel !== 'Unknown' ? <span>{languageLabel}</span> : null}
            {group.creator_name ? (
              <span title={group.creator_name} className="truncate font-medium text-foreground/80">
                {group.creator_name}
              </span>
            ) : null}
            {group.hits.length > 1 ? (
              <span className="ml-auto shrink-0 rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-secondary-foreground">
                {group.hits.length} moments
              </span>
            ) : null}
          </div>

          <h3 className="line-clamp-2 font-serif text-base font-semibold leading-snug tracking-[-0.01em] text-foreground sm:text-lg">
            <Link
              href={headerHref}
              className="transition-colors hover:text-primary focus-visible:outline-none focus-visible:underline"
            >
              {group.title || 'Untitled episode'}
            </Link>
          </h3>
        </div>
      </div>

      <div className="mt-3 space-y-1.5 border-l-2 border-border/80 pl-3.5 sm:ml-6 sm:pl-4">
        {group.hits.map((hit, idx) => {
          const startSecs = parseTimeToSeconds(hit.start)
          const safeStart = startSecs !== null ? Math.floor(startSecs) : 0
          const time = startSecs !== null ? formatSeconds(startSecs) : '00:00'
          const hitHref = `${baseHref}?t=${safeStart}`
          const matchPct =
            typeof hit.similarity === 'number' &&
            Number.isFinite(hit.similarity) &&
            hit.similarity > 0
              ? Math.min(100, Math.round(hit.similarity * 100))
              : null

          return (
            <Link
              key={`${safeStart}-${idx}`}
              href={hitHref}
              className="group/hit flex items-start gap-2.5 rounded-xl px-2.5 py-2 transition-colors hover:bg-accent/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-3"
            >
              <span className="shrink-0 rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-primary transition-colors group-hover/hit:bg-primary group-hover/hit:text-primary-foreground">
                [{time}]
              </span>
              {hit.text ? (
                <blockquote className="min-w-0 flex-1 text-sm leading-relaxed text-foreground/90">
                  &ldquo;
                  <HighlightText
                    text={hit.text.trim()}
                    query={query}
                    splitTerms
                    markClassName={MOMENT_MARK_CLASS}
                  />
                  &rdquo;
                </blockquote>
              ) : (
                <span className="min-w-0 flex-1" />
              )}
              <span className="flex shrink-0 items-center gap-1 pt-0.5 text-xs text-muted-foreground">
                {matchPct !== null ? (
                  <span className="font-mono tabular-nums">{matchPct}%</span>
                ) : null}
                <ArrowUpRight
                  className="h-3.5 w-3.5 text-primary transition-transform group-hover/hit:-translate-y-0.5 group-hover/hit:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </Link>
          )
        })}
      </div>
    </article>
  )
}

function Filter({
  label,
  value,
  options,
  change,
}: {
  label: string
  value: string
  options: string[][]
  change: (value: string) => void
}) {
  return (
    <Select value={value || 'all'} onValueChange={(next) => change(next === 'all' ? '' : next)}>
      <SelectTrigger
        className="h-10 min-w-0 flex-1 px-2 text-xs sm:w-40 sm:flex-none sm:px-3 sm:text-sm"
        aria-label={'Filter by ' + label}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-[min(22rem,var(--radix-select-content-available-height))]">
        <SelectItem value="all">All {label}s</SelectItem>
        {options.map(([code, name]) => (
          <SelectItem key={code} value={code}>
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

interface Results {
  sources?: SourceShallow[]
  arcs?: PlaylistShallow[]
  hits?: SpokenSearchHit[]
  next?: number
}

export function ExploreClient() {
  const params = useSearchParams()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const rawTab = params.get('tab')
  const tab = rawTab === 'moments' || rawTab === 'arcs' ? rawTab : 'sources'
  const q = params.get('q')?.trim() || ''
  const rawType = params.get('type') || ''
  const type = isValidSourceType(rawType) ? rawType : undefined
  const rawLang = params.get('lang') || ''
  const lang = Object.hasOwn(LANGUAGE_CODES, rawLang) ? rawLang : ''
  const [input, setInput] = useState(q)
  useEffect(() => setInput(q), [q])

  // App Router keeps useSearchParams in sync with local history changes.
  function navigate(patch: Record<string, string>, replace = false) {
    const next = new URLSearchParams(window.location.search)
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    const qs = next.toString()
    const url = qs ? '/explore?' + qs : '/explore'
    if (url === location.pathname + location.search) return
    if (replace) window.history.replaceState(null, '', url)
    else window.history.pushState(null, '', url)
  }

  useEffect(() => {
    const term = input.trim()
    if (term === q || parseMediaUrl(term)) return
    const id = setTimeout(() => navigate({ q: term }, true), 180)
    return () => clearTimeout(id)
  }, [input, q])

  const prompt = tab === 'moments' && !q
  const queryKey =
    tab === 'sources' && !q
      ? exploreSourcesQueryKey(user?.uid)
      : ([
          tab === 'arcs' ? 'explore-arcs' : 'archive',
          user?.uid,
          tab,
          tab !== 'arcs' && q,
          tab === 'moments' && type,
          tab === 'moments' && lang,
        ] as const)

  const results = useInfiniteQuery({
    queryKey,
    enabled: !prompt,
    initialPageParam: 0,
    queryFn: async ({ pageParam: offset, signal }): Promise<Results> => {
      if (tab === 'arcs') {
        const arcs = await getPlaylists({ limit, offset }, { signal })
        return { arcs, next: arcs.length === limit ? offset + limit : undefined }
      }
      if (tab === 'moments') {
        try {
          const { hits, total } = await searchSpokenMoments(
            { q, offset, limit, source_type: type, lang },
            { signal },
          )
          const next = offset + hits.length
          return { hits, next: hits.length && next < total ? next : undefined }
        } catch (error) {
          if (!(error instanceof ApiError && [404, 501].includes(error.status))) throw error
        }
      }
      const sources = await getSources({ q, offset, limit }, { signal })
      return { sources, next: sources.length === limit ? offset + limit : undefined }
    },
    getNextPageParam: (page) => page.next,
    placeholderData:
      tab === 'sources' && !q && !type && !lang
        ? (): InfiniteData<Results, number> | undefined => {
            const seeded = queryClient.getQueryData<SourceShallow[]>(['home-sources-seed'])
            return seeded?.length
              ? { pages: [{ sources: seeded }], pageParams: [0] }
              : undefined
          }
        : undefined,
    retry: false,
  })

  const pages = results.data?.pages
  const sources = useMemo(
    () =>
      (pages ?? [])
        .flatMap((page) => page.sources ?? [])
        .filter(
          (s) =>
            (!type || type === s.source_type) &&
            (!lang || s.lang?.toLowerCase().startsWith(lang)),
        ),
    [pages, type, lang],
  )
  const arcs = useMemo(() => {
    const needle = q.toLowerCase()
    return (pages ?? [])
      .flatMap((page) => page.arcs ?? [])
      .filter(
        (a) =>
          !needle ||
          [a.name, a.title, a.description].join(' ').toLowerCase().includes(needle),
      )
  }, [pages, q])
  const hits = useMemo(() => (pages ?? []).flatMap((page) => page.hits ?? []), [pages])
  const groupedMoments = useMemo(() => groupMomentsBySource(hits), [hits])

  const fallback = tab === 'moments' && Boolean(pages?.[0]?.sources)
  const hasResults = sources.length + arcs.length + hits.length > 0
  const clear = () => {
    setInput('')
    navigate({ q: '', type: '', lang: '' })
  }
  return (
    <div className="mx-auto max-w-[1240px] space-y-6 px-4 py-8 sm:px-9 sm:py-12 xl:px-14">
      <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
        Explore the archive
      </h1>
      <ArchiveSearch value={input} onChange={setInput} onSearch={(term) => navigate({ q: term })} />
      <Tabs value={tab} onValueChange={(nextTab) => navigate({ tab: nextTab })}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <TabsList aria-label="Search in" className="h-12 w-full sm:w-auto">
            {Object.entries(tabs).map(([key, label]) => (
              <TabsTrigger
                key={key}
                value={key}
                className="h-10 flex-1 px-2 text-[13px] sm:px-4 sm:text-sm"
              >
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          {tab !== 'arcs' && (
            <div className="flex w-full gap-2 sm:w-auto">
              <Filter
                label="platform"
                value={type || ''}
                options={platforms}
                change={(nextType) => navigate({ type: nextType })}
              />
              <Filter
                label="language"
                value={lang}
                options={languages}
                change={(nextLang) => navigate({ lang: nextLang })}
              />
              {(q || type || lang) && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Clear filters and search"
                  onClick={clear}
                >
                  <FilterX />
                </Button>
              )}
            </div>
          )}
        </div>
        <TabsContent value={tab} className="mt-6 space-y-6">
          {prompt ? (
            <div className="mx-auto max-w-lg space-y-4 py-10 text-center">
              <h2 className="font-serif text-2xl">Find a phrase in a recording</h2>
              <p className="text-sm text-muted-foreground">
                Enter a topic or select an example to see when someone mentioned it.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {['Memory', 'Climate', 'AI safety'].map((term) => (
                  <Button key={term} variant="secondary" onClick={() => navigate({ q: term })}>
                    {term}
                  </Button>
                ))}
              </div>
            </div>
          ) : results.isPending ? (
            <div
              role="status"
              aria-label="Loading results"
              className="grid gap-4 sm:gap-5 lg:grid-cols-2"
            >
              {[1, 2, 3, 4].map((n) => (
                <Skeleton key={n} className="h-40 rounded-2xl" />
              ))}
            </div>
          ) : results.isError && (!results.data || results.isPlaceholderData) ? (
            <ServiceUnavailableState
              onRetry={() => void results.refetch()}
              isRetrying={results.isFetching}
            />
          ) : (
            <>
              {fallback && (
                <p role="status" className="text-sm text-muted-foreground">
                  Transcript search is unavailable. Showing title and creator matches.
                </p>
              )}
              {groupedMoments.length > 0 && (
                <div className="space-y-4">
                  {groupedMoments.map((group) => (
                    <EpisodeMomentsCard key={group.key} group={group} query={q} />
                  ))}
                </div>
              )}
              {sources.length > 0 && (
                <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
                  {sources.map((s) => (
                    <SourceCard key={s.source_type + s.source_id} source={s} highlightQuery={q} />
                  ))}
                </div>
              )}
              {tab === 'arcs' && (
                <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                  <CreateArcCard />
                  {arcs.map((arc) => (
                    <ArcCard key={arc.uid} arc={arc} />
                  ))}
                </div>
              )}
              {!hasResults && (
                <div className="space-y-4 py-6 text-center">
                  <p role="status">
                    {results.hasNextPage
                      ? 'No matches on the pages loaded so far.'
                      : 'No matches found.'}
                  </p>
                  {(q || type || lang) && (
                    <Button variant="outline" onClick={clear}>
                      Clear search and filters
                    </Button>
                  )}
                </div>
              )}
              {results.hasNextPage && (
                <div className="text-center">
                  <Button
                    variant="outline"
                    disabled={results.isFetchingNextPage}
                    onClick={() => void results.fetchNextPage()}
                  >
                    {results.isFetchingNextPage
                      ? 'Loading…'
                      : results.isFetchNextPageError
                        ? 'Try again'
                        : 'Load more'}
                  </Button>
                </div>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

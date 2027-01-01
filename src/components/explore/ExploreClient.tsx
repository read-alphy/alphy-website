'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { type InfiniteData, useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { FilterX } from 'lucide-react'

import { ArcCard } from '@/components/shared/ArcCard'
import { ArchiveSearch } from '@/components/shared/ArchiveSearch'
import { PlatformIcon } from '@/components/shared/PlatformIcon'
import { ServiceUnavailableState } from '@/components/shared/ServiceUnavailableState'
import { SourceCard, SourceTile } from '@/components/shared/SourceCard'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getPlaylists, getSources } from '@/lib/api/endpoints'
import {
  EXPLORE_PAGE_LIMIT,
  type ExplorePageResult,
  type ExploreShelf,
  exploreArcsInfiniteQuery,
  explorePlatformInfiniteQuery,
  exploreShelvesQuery,
} from '@/lib/explore-shelves'
import { LANGUAGE_CODES, LANGUAGE_OPTIONS } from '@/lib/languages'
import {
  getSourceTypeMeta,
  isValidSourceType,
  parseMediaUrl,
} from '@/lib/media-url'
import {
  isValidTopicFilter,
  TOPIC_DOMAINS,
  TOPICS_BY_DOMAIN,
} from '@/lib/topics'
import { cn } from '@/lib/utils'
import { useAuthSession } from '@/providers/auth-provider'
import {
  type SourceShallow,
  type SourceType,
} from '@/types/api'

const PLATFORMS: SourceType[] = ['yt', 'sp', 'ap', 'x', 'tw']
const tabs = { sources: 'Summaries', arcs: 'Arcs' }
const limit = EXPLORE_PAGE_LIMIT

function LanguageFilter({ value, change }: { value: string; change: (value: string) => void }) {
  return (
    <Select value={value || 'all'} onValueChange={(next) => change(next === 'all' ? '' : next)}>
      <SelectTrigger className="min-w-0 flex-1 sm:w-44 sm:flex-none" aria-label="Filter by language">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-[min(22rem,var(--radix-select-content-available-height))]">
        <SelectItem value="all">All languages</SelectItem>
        {LANGUAGE_OPTIONS.map(([code, name]) => (
          <SelectItem key={code} value={code}>
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function TopicFilter({ value, change }: { value: string; change: (value: string) => void }) {
  return (
    <Select value={value || 'all'} onValueChange={(next) => change(next === 'all' ? '' : next)}>
      <SelectTrigger className="min-w-0 flex-1 sm:w-52 sm:flex-none" aria-label="Filter by topic">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-[min(24rem,var(--radix-select-content-available-height))]">
        <SelectItem value="all">All topics</SelectItem>
        {TOPIC_DOMAINS.map((domain) => {
          const items = TOPICS_BY_DOMAIN[domain.id]
          return (
            <SelectGroup key={domain.id}>
              <SelectSeparator />
              <SelectLabel>{domain.label}</SelectLabel>
              {domain.id !== 'other' && (
                <SelectItem value={domain.id}>All {domain.label}</SelectItem>
              )}
              {items.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          )
        })}
      </SelectContent>
    </Select>
  )
}

function DomainQuickFilter({ value, change }: { value: string; change: (value: string) => void }) {
  const domains = TOPIC_DOMAINS.filter((d) => d.id !== 'other')
  return (
    <div role="group" aria-label="Filter by topic domain" className="flex flex-wrap gap-2">
      <button
        type="button"
        aria-pressed={!value}
        onClick={() => change('')}
        className={cn(
          'inline-flex h-[38px] items-center rounded-md border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          !value
            ? 'border-foreground text-foreground'
            : 'border-input text-muted-foreground hover:text-foreground',
        )}
      >
        All topics
      </button>
      {domains.map((domain) => {
        const active = value === domain.id
        return (
          <button
            key={domain.id}
            type="button"
            aria-pressed={active}
            onClick={() => change(active ? '' : domain.id)}
            className={cn(
              'inline-flex h-[38px] items-center rounded-md border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              active
                ? 'border-foreground text-foreground'
                : 'border-input text-muted-foreground hover:text-foreground',
            )}
          >
            {domain.label}
          </button>
        )
      })}
    </div>
  )
}

function PlatformFilter({
  value,
  change,
  onPrefetch,
}: {
  value?: string
  change: (value: string) => void
  onPrefetch?: (type: SourceType) => void
}) {
  const options: [string, string][] = [
    ['', 'All'],
    ...PLATFORMS.map((type): [string, string] => [type, getSourceTypeMeta(type).label]),
  ]
  return (
    <div role="group" aria-label="Filter by platform" className="flex flex-wrap gap-2">
      {options.map(([type, label]) => {
        const active = (value || '') === type
        const prefetch = type && !active && onPrefetch ? () => onPrefetch(type as SourceType) : undefined
        return (
          <button
            key={label}
            type="button"
            aria-pressed={active}
            onPointerEnter={prefetch}
            onFocus={prefetch}
            onClick={() => change(type)}
            className={cn(
              'inline-flex h-[42px] items-center gap-2 rounded-md border px-3.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-base',
              active
                ? 'border-foreground text-foreground'
                : 'border-input text-muted-foreground hover:text-foreground',
            )}
          >
            {type && <PlatformIcon type={type as SourceType} />}
            {label}
          </button>
        )
      })}
    </div>
  )
}

/** Search results and Spaces render as rows (with inline timestamped quotes); browse shelves render as tiles. */
function Recordings({
  sources,
  query,
  prioritizeFirstRow = false,
}: {
  sources: SourceShallow[]
  query?: string
  prioritizeFirstRow?: boolean
}) {
  if (!query && sources.every((s) => s.source_type !== 'sp' && s.source_type !== 'up')) {
    return (
      <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
        {sources.map((s, i) => (
          <SourceTile
            key={s.source_type + s.source_id}
            source={s}
            highlightQuery={query}
            priority={prioritizeFirstRow && i < 4}
          />
        ))}
      </div>
    )
  }
  return (
    <div className="rows">
      {sources.map((s) => (
        <SourceCard key={s.source_type + s.source_id} source={s} highlightQuery={query} />
      ))}
    </div>
  )
}

const loadingRows = (
  <div role="status" aria-label="Loading results" className="rows">
    {[1, 2, 3, 4, 5, 6].map((n) => (
      <Skeleton key={n} className="my-4 h-7 rounded-md" />
    ))}
  </div>
)

/** The start page groups recordings by platform, so one busy platform cannot hide the others. */
function Shelves({
  initialShelves,
  onSelect,
  onPrefetch,
}: {
  initialShelves?: ExploreShelf[]
  onSelect: (type: SourceType) => void
  onPrefetch: (type: SourceType) => void
}) {
  const { user } = useAuthSession()
  const shelves = useQuery(exploreShelvesQuery(user?.uid, initialShelves))
  if (shelves.isPending) return loadingRows
  if (shelves.isError)
    return (
      <ServiceUnavailableState
        onRetry={() => void shelves.refetch()}
        isRetrying={shelves.isFetching}
      />
    )
  return (
    <div className="space-y-16 pt-4">
      {shelves.data.map(({ type, sources }, shelfIdx) => {
        const { label } = getSourceTypeMeta(type)
        return (
          <section key={type} aria-labelledby={'shelf-' + type}>
            <div className="mb-6 flex items-center justify-between gap-4">
              <h2 id={'shelf-' + type} className="h-sec flex items-center gap-3">
                <PlatformIcon type={type} className="size-6" />
                {label}
              </h2>
              <Button
                variant="secondary"
                aria-label={'See all from ' + label}
                onPointerEnter={() => onPrefetch(type)}
                onFocus={() => onPrefetch(type)}
                onClick={() => {
                  onSelect(type)
                  window.scrollTo({ top: 0 })
                }}
              >
                See all
              </Button>
            </div>
            <Recordings sources={sources} prioritizeFirstRow={shelfIdx === 0} />
          </section>
        )
      })}
    </div>
  )
}

export function ExploreClient({ initialShelves }: { initialShelves?: ExploreShelf[] } = {}) {
  const params = useSearchParams()
  const queryClient = useQueryClient()
  const { user } = useAuthSession()
  const rawTab = params.get('tab')
  const tab = rawTab === 'arcs' ? 'arcs' : 'sources'
  const q = params.get('q')?.trim() || ''
  const rawType = params.get('type') || ''
  const type = isValidSourceType(rawType) ? rawType : undefined
  const rawLang = params.get('lang') || ''
  const lang = Object.hasOwn(LANGUAGE_CODES, rawLang) ? rawLang : ''
  const rawTopic = params.get('topic') || ''
  const topic = isValidTopicFilter(rawTopic) ? rawTopic.trim().toLowerCase() : ''
  const [input, setInput] = useState(q)
  const deferredInput = useDeferredValue(input)
  useEffect(() => setInput(q), [q])

  // App Router keeps useSearchParams in sync with local history changes.
  function navigate(patch: Record<string, string>, replace = false) {
    const next = new URLSearchParams(window.location.search)
    if (next.get('tab') === 'moments') next.delete('tab')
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

  const start = tab === 'sources' && !q && !type && !lang && !topic
  const queryKey =
    tab === 'arcs'
      ? ['explore-arcs', user?.uid, q, topic]
      : ['archive', user?.uid, tab, q, type, lang, topic]

  const shelfPlaceholder = useMemo<InfiniteData<ExplorePageResult, number> | undefined>(() => {
    if (tab !== 'sources' || !type || q || lang || topic) return undefined
    const cachedShelves =
      queryClient.getQueryData<ExploreShelf[]>(['explore-shelves', user?.uid]) ?? initialShelves
    const matched = cachedShelves?.find((s) => s.type === type)
    if (!matched?.sources.length) return undefined
    return {
      pages: [{ sources: matched.sources }],
      pageParams: [0],
    }
  }, [initialShelves, lang, q, queryClient, tab, topic, type, user?.uid])

  const results = useInfiniteQuery<
    ExplorePageResult,
    Error,
    InfiniteData<ExplorePageResult, number>,
    readonly unknown[],
    number
  >({
    queryKey,
    enabled: !start,
    initialPageParam: 0,
    placeholderData: (previousData, previousQuery) => {
      if (shelfPlaceholder) return shelfPlaceholder
      if (previousData && previousQuery?.queryKey[0] === queryKey[0]) {
        return previousData
      }
      return undefined
    },
    queryFn: async ({ pageParam: offset, signal }): Promise<ExplorePageResult> => {
      if (tab === 'arcs') {
        const arcs = await getPlaylists(
          { limit, offset, q: q || undefined, topic: topic || undefined },
          { signal },
        )
        return { arcs, next: arcs.length === limit ? offset + limit : undefined }
      }
      const sources = await getSources(
        { q, offset, limit, source_type: type, lang, topic: topic || undefined },
        { signal },
      )
      return { sources, next: sources.length === limit ? offset + limit : undefined }
    },
    getNextPageParam: (page) => page.next,
    retry: false,
  })

  const prefetchPlatform = (nextType: SourceType) => {
    if (tab !== 'sources' || q || lang || topic) return
    void queryClient.prefetchInfiniteQuery(explorePlatformInfiniteQuery(user?.uid, nextType))
  }

  const prefetchTab = (nextTab: string) => {
    if (nextTab === 'arcs' && !q && !topic) {
      void queryClient.prefetchInfiniteQuery(exploreArcsInfiniteQuery(user?.uid))
    } else if (nextTab === 'sources' && !q && !type && !lang && !topic) {
      void queryClient.prefetchQuery(exploreShelvesQuery(user?.uid))
    }
  }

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
    const liveNeedle = tab === 'arcs' ? deferredInput.trim() : ''
    const filterLocally = liveNeedle && liveNeedle !== q ? liveNeedle.toLowerCase() : ''
    return (pages ?? [])
      .flatMap((page) => page.arcs ?? [])
      .filter(
        (a) =>
          !filterLocally ||
          [a.name, a.title, a.description].join(' ').toLowerCase().includes(filterLocally),
      )
  }, [pages, q, tab, deferredInput])

  const hasResults = sources.length + arcs.length > 0

  const clear = () => {
    setInput('')
    navigate({ q: '', type: '', lang: '', topic: '' })
  }
  return (
    <div className="page space-y-8 pb-20 pt-10 sm:pb-32 sm:pt-16">
      <h1 className="h-page">
        {tab === 'arcs' ? (
          <>
            Arcs. <span className="soft">Ask a whole series at once.</span>
          </>
        ) : (
          <>
            Explore. <span className="soft">Every public recording, open to read.</span>
          </>
        )}
      </h1>
      <ArchiveSearch value={input} onChange={setInput} onSearch={(term) => navigate({ q: term })} />
      <Tabs value={tab} onValueChange={(nextTab) => navigate({ tab: nextTab })}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList aria-label="Search in" className="w-full sm:w-auto">
            {Object.entries(tabs).map(([key, label]) => (
              <TabsTrigger
                key={key}
                value={key}
                onPointerEnter={() => prefetchTab(key)}
                onFocus={() => prefetchTab(key)}
                className="flex-1 sm:text-base"
              >
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          {tab === 'arcs' ? (
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <TopicFilter value={topic} change={(nextTopic) => navigate({ topic: nextTopic })} />
              {(q || topic) && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Clear filters and search"
                  onClick={clear}
                >
                  <FilterX />
                </Button>
              )}
              <Button variant="outline" asChild>
                <Link href="/arc/createArc">New Arc</Link>
              </Button>
            </div>
          ) : (
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <TopicFilter value={topic} change={(nextTopic) => navigate({ topic: nextTopic })} />
              <LanguageFilter value={lang} change={(nextLang) => navigate({ lang: nextLang })} />
              {(q || type || lang || topic) && (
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
        {tab === 'arcs' ? (
          <div className="mt-6 space-y-4">
            <p className="max-w-[60ch] text-muted-foreground">
              Each Arc holds a full series or a set of talks on one subject. Open one, ask a
              question, and every answer links to the moment it was said.
            </p>
            <DomainQuickFilter value={topic} change={(nextTopic) => navigate({ topic: nextTopic })} />
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <PlatformFilter
              value={type}
              change={(nextType) => navigate({ type: nextType })}
              onPrefetch={prefetchPlatform}
            />
            <DomainQuickFilter
              value={topic}
              change={(nextTopic) => navigate({ topic: nextTopic })}
            />
          </div>
        )}
        <TabsContent value={tab} className="mt-6 space-y-6">
          {start ? (
            <Shelves
              initialShelves={initialShelves}
              onSelect={(nextType) => navigate({ type: nextType })}
              onPrefetch={prefetchPlatform}
            />
          ) : results.isPending ? (
            loadingRows
          ) : results.isError && !results.data ? (
            <ServiceUnavailableState
              onRetry={() => void results.refetch()}
              isRetrying={results.isFetching}
            />
          ) : (
            <div
              className={cn(
                'space-y-6 transition-opacity duration-150',
                results.isPlaceholderData && results.isFetching && 'opacity-70',
              )}
            >
              {sources.length > 0 && <Recordings sources={sources} query={q} />}
              {arcs.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {arcs.map((arc) => (
                    <ArcCard key={arc.uid} arc={arc} />
                  ))}
                </div>
              )}
              {!hasResults && results.isPlaceholderData && results.isFetching ? (
                loadingRows
              ) : !hasResults ? (
                <div className="space-y-4 py-6 text-center">
                  <p role="status">No matches found.</p>
                  {(q || type || lang || topic) && (
                    <Button variant="outline" onClick={clear}>
                      Clear search and filters
                    </Button>
                  )}
                </div>
              ) : null}
              {hasResults && results.hasNextPage && !results.isPlaceholderData && (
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
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { type InfiniteData, useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { FilterX } from 'lucide-react'

import { EpisodeMomentsCard, groupMomentsBySource } from '@/components/explore/MomentHitCard'
import { ArcCard, CreateArcCard } from '@/components/shared/ArcCard'
import { ArchiveSearch } from '@/components/shared/ArchiveSearch'
import { ServiceUnavailableState } from '@/components/shared/ServiceUnavailableState'
import { SourceCard } from '@/components/shared/SourceCard'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ApiError } from '@/lib/api/client'
import { getPlaylists, getSources, searchSpokenMoments } from '@/lib/api/endpoints'
import { LANGUAGE_CODES } from '@/lib/languages'
import { getSourceTypeMeta, isValidSourceType, parseMediaUrl } from '@/lib/media-url'
import { useAuth } from '@/providers/auth-provider'
import {
  type PlaylistShallow,
  type SourceShallow,
  type SpokenSearchHit,
  VALID_SOURCE_TYPES,
} from '@/types/api'

const platforms = VALID_SOURCE_TYPES.map((type) => [type, getSourceTypeMeta(type).label])
const languages = Object.entries(LANGUAGE_CODES).sort((a, b) => a[1].localeCompare(b[1]))
const tabs = { sources: 'Summaries', moments: 'Moments', arcs: 'Arcs' }
const limit = 24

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
    const url = '/explore?' + next.toString()
    if (url === location.pathname + location.search) return
    if (replace) window.history.replaceState(null, '', url)
    else window.history.pushState(null, '', url)
  }

  useEffect(() => {
    const term = input.trim()
    if (term === q || parseMediaUrl(term)) return
    const id = setTimeout(() => navigate({ q: term }, true), 350)
    return () => clearTimeout(id)
  }, [input, q])

  const prompt = tab === 'moments' && !q
  const results = useInfiniteQuery({
    queryKey: [
      tab === 'arcs' ? 'explore-arcs' : 'archive',
      user?.uid,
      tab,
      tab !== 'arcs' && q,
      tab === 'moments' && type,
      tab === 'moments' && lang,
    ],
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

  const pages = results.data?.pages ?? []
  const sources = pages
    .flatMap((page) => page.sources ?? [])
    .filter(
      (s) => (!type || type === s.source_type) && (!lang || s.lang?.toLowerCase().startsWith(lang)),
    )
  const arcs = pages
    .flatMap((page) => page.arcs ?? [])
    .filter(
      (a) => !q || [a.name, a.title, a.description].join(' ').toLowerCase().includes(q.toLowerCase()),
    )
  const hits = pages.flatMap((page) => page.hits ?? [])
  const fallback = tab === 'moments' && !!pages[0]?.sources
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
      <Tabs value={tab} onValueChange={(tab) => navigate({ tab })}>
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
                change={(type) => navigate({ type })}
              />
              <Filter
                label="language"
                value={lang}
                options={languages}
                change={(lang) => navigate({ lang })}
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
          ) : results.isError && !results.data ? (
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
              {hits.length > 0 && (
                <div className="space-y-4">
                  {groupMomentsBySource(hits).map((group) => (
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

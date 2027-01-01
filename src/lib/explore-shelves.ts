import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query'

import { getPlaylists, getSources } from '@/lib/api/endpoints'
import type { PlaylistShallow, SourceShallow, SourceType } from '@/types/api'

export const EXPLORE_PAGE_LIMIT = 24

/** Platforms on the Explore start page, largest first, with the number of recordings to show. */
export const SHELVES: readonly { type: SourceType; limit: number }[] = [
  { type: 'yt', limit: 8 },
  { type: 'sp', limit: 5 },
  { type: 'ap', limit: 4 },
]

export interface ExploreShelf {
  type: SourceType
  sources: SourceShallow[]
}

export interface ExplorePageResult {
  sources?: SourceShallow[]
  arcs?: PlaylistShallow[]
  next?: number
}

export function exploreShelvesQuery(uid?: string, initialShelves?: ExploreShelf[]) {
  return queryOptions({
    queryKey: ['explore-shelves', uid],
    queryFn: async ({ signal }): Promise<ExploreShelf[]> => {
      const lists = await Promise.all(
        SHELVES.map(({ type, limit }) => getSources({ source_type: type, limit }, { signal })),
      )
      return SHELVES.map(({ type }, i) => ({
        type,
        sources: lists[i].filter((source) => source.source_type === type),
      })).filter(({ sources }) => sources.length > 0)
    },
    initialData: initialShelves && initialShelves.length > 0 ? initialShelves : undefined,
    staleTime: 60_000,
    retry: false,
  })
}

export function exploreArcsInfiniteQuery(uid?: string) {
  return infiniteQueryOptions({
    queryKey: ['explore-arcs', uid, '', ''] as const,
    initialPageParam: 0,
    queryFn: async ({ pageParam: offset, signal }): Promise<ExplorePageResult> => {
      const arcs = await getPlaylists({ limit: EXPLORE_PAGE_LIMIT, offset }, { signal })
      return { arcs, next: arcs.length === EXPLORE_PAGE_LIMIT ? offset + EXPLORE_PAGE_LIMIT : undefined }
    },
    getNextPageParam: (page) => page.next,
    staleTime: 60_000,
    retry: false,
  })
}

export function explorePlatformInfiniteQuery(uid: string | undefined, type: SourceType) {
  return infiniteQueryOptions({
    queryKey: ['archive', uid, 'sources', '', type, '', ''] as const,
    initialPageParam: 0,
    queryFn: async ({ pageParam: offset, signal }): Promise<ExplorePageResult> => {
      const sources = await getSources(
        { q: '', offset, limit: EXPLORE_PAGE_LIMIT, source_type: type, lang: '' },
        { signal },
      )
      return {
        sources,
        next: sources.length === EXPLORE_PAGE_LIMIT ? offset + EXPLORE_PAGE_LIMIT : undefined,
      }
    },
    getNextPageParam: (page) => page.next,
    staleTime: 60_000,
    retry: false,
  })
}

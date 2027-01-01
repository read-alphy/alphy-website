import type { Metadata } from 'next'
import * as React from 'react'

import { ExploreClient } from '@/components/explore/ExploreClient'
import { Skeleton } from '@/components/ui/skeleton'
import { getSources } from '@/lib/api/endpoints'
import { type ExploreShelf, SHELVES } from '@/lib/explore-shelves'

export const revalidate = 120

export const metadata: Metadata = {
  title: 'Explore Archive',
  description:
    'Search spoken moments, summaries, and curated arcs across YouTube, X Spaces, Twitch, and Apple Podcasts.',
}

function ExploreSkeleton() {
  return (
    <div className="page space-y-6 py-10 sm:py-16">
      <div className="space-y-2">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-5 w-full max-w-80" />
      </div>
      <Skeleton className="h-12 w-full rounded-xl" />
      <div className="flex gap-2">
        <Skeleton className="h-9 w-28" />
        <Skeleton className="h-9 w-28" />
        <Skeleton className="h-9 w-24" />
      </div>
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-40 w-full rounded-xl" />
        ))}
      </div>
    </div>
  )
}

async function fetchInitialShelves(): Promise<ExploreShelf[] | undefined> {
  const settled = await Promise.allSettled(
    SHELVES.map(({ type, limit }) =>
      getSources(
        { source_type: type, limit },
        { auth: 'none', timeoutMs: 3000, next: { revalidate: 120 } },
      ),
    ),
  )
  const shelves: ExploreShelf[] = []
  for (let i = 0; i < SHELVES.length; i++) {
    const res = settled[i]
    if (res.status !== 'fulfilled' || !Array.isArray(res.value)) continue
    const type = SHELVES[i].type
    const filtered = res.value.filter((source) => source.source_type === type)
    if (filtered.length > 0) {
      shelves.push({ type, sources: filtered })
    }
  }
  return shelves.length > 0 ? shelves : undefined
}

export default async function ExplorePage() {
  const initialShelves = await fetchInitialShelves()
  return (
    <React.Suspense fallback={<ExploreSkeleton />}>
      <ExploreClient initialShelves={initialShelves} />
    </React.Suspense>
  )
}

import type { Metadata } from 'next'
import * as React from 'react'

import { ExploreClient } from '@/components/explore/ExploreClient'
import { Skeleton } from '@/components/ui/skeleton'

export const metadata: Metadata = {
  title: 'Explore Archive',
  description:
    'Search spoken moments, summaries, and curated arcs across YouTube, X Spaces, Twitch, and Apple Podcasts.',
}

function ExploreSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1240px] space-y-6 px-4 py-8 sm:px-9 sm:py-12 xl:px-14">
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
          <Skeleton key={index} className="h-40 w-full rounded-2xl" />
        ))}
      </div>
    </div>
  )
}

export default function ExplorePage() {
  return (
    <React.Suspense fallback={<ExploreSkeleton />}>
      <ExploreClient />
    </React.Suspense>
  )
}

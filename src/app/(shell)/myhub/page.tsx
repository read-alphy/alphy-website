import { Suspense } from 'react'
import type { Metadata } from 'next'

import { MyHubClient } from '@/components/hub/MyHubClient'
import { Skeleton } from '@/components/ui/skeleton'

export const metadata: Metadata = {
  title: 'My Library',
  description: 'Manage your submitted sources, audio uploads, bookmarks, Arcs, and library Q&A.',
  robots: { index: false, follow: false },
}

function MyHubFallback() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-72" />
      </div>
      <Skeleton className="h-10 w-full max-w-lg" />
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    </div>
  )
}

export default function MyHubPage() {
  return (
    <Suspense fallback={<MyHubFallback />}>
      <MyHubClient />
    </Suspense>
  )
}

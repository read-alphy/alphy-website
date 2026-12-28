import { Suspense } from 'react'
import type { Metadata } from 'next'

import { MyHubClient } from '@/components/hub/MyHubClient'
import { Skeleton } from '@/components/ui/skeleton'

export const metadata: Metadata = {
  title: 'My Library — Alphy',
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
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-56 rounded-xl" />
        <Skeleton className="h-56 rounded-xl" />
        <Skeleton className="h-56 rounded-xl" />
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

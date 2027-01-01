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
    <div className="page space-y-8 py-10 sm:py-16">
      <div className="space-y-2">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-72" />
      </div>
      <Skeleton className="h-10 w-full max-w-lg" />
      <Skeleton className="h-72 rounded-xl" />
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

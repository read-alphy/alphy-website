import { Suspense } from 'react'
import type { Metadata } from 'next'

import { HistoryClient } from '@/components/history/HistoryClient'
import { Skeleton } from '@/components/ui/skeleton'

export const metadata: Metadata = {
  title: 'Studio History — Alphy',
  description: 'Review, copy, and download your generated Studio outputs.',
  robots: { index: false, follow: false },
}

function HistoryFallback() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <Skeleton className="h-8 w-44" />
      <Skeleton className="h-10 w-full" />
      <div className="space-y-3">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
    </div>
  )
}

export default function HistoryPage() {
  return (
    <Suspense fallback={<HistoryFallback />}>
      <HistoryClient />
    </Suspense>
  )
}

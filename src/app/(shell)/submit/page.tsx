import { Suspense } from 'react'
import type { Metadata } from 'next'

import { SubmitClient } from '@/components/submit/SubmitClient'
import { Skeleton } from '@/components/ui/skeleton'

export const metadata: Metadata = {
  title: 'Submit Media — Alphy',
  description: 'Paste a media URL or upload an audio recording to transcribe and summarize.',
  robots: { index: false, follow: false },
}

function SubmitFallback() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-80" />
      </div>
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  )
}

export default function SubmitPage() {
  return (
    <Suspense fallback={<SubmitFallback />}>
      <SubmitClient />
    </Suspense>
  )
}

import { Suspense } from 'react'
import type { Metadata } from 'next'

import { MyHubClient } from '@/components/hub/MyHubClient'

export const metadata: Metadata = {
  title: 'Studio History',
  description: 'Review, copy, and download your generated Studio outputs.',
  robots: { index: false, follow: false },
}

export default function HistoryPage() {
  return (
    <Suspense>
      <MyHubClient />
    </Suspense>
  )
}

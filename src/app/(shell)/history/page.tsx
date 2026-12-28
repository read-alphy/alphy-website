import type { Metadata } from 'next'

import { HistoryClient } from '@/components/history/HistoryClient'

export const metadata: Metadata = {
  title: 'History',
  description: 'Review, copy, and download your generated Studio outputs.',
  robots: { index: false, follow: false },
}

export default function HistoryPage() {
  return <HistoryClient />
}

import { Suspense } from 'react'
import type { Metadata } from 'next'

import { CheckoutSuccessClient } from '@/components/plans/CheckoutSuccessClient'
import { Skeleton } from '@/components/ui/skeleton'

export const metadata: Metadata = {
  title: 'Payment Complete — Alphy',
  description: 'Your credits have been added to your Alphy account.',
  robots: { index: false, follow: false },
}

function CheckoutSuccessFallback() {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col items-center px-4 py-16 sm:px-6">
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  )
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<CheckoutSuccessFallback />}>
      <CheckoutSuccessClient />
    </Suspense>
  )
}

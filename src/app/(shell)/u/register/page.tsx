import { Suspense } from 'react'
import type { Metadata } from 'next'

import { RegisterClient } from '@/components/auth/RegisterClient'
import { Skeleton } from '@/components/ui/skeleton'

export const metadata: Metadata = {
  title: 'Create Account — Alphy',
  description: 'Create an Alphy account to transcribe, summarize, and organize spoken media.',
  robots: { index: false, follow: false },
}

function AuthFallback() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-4 py-12 sm:px-6">
      <Skeleton className="h-[480px] w-full rounded-xl" />
    </div>
  )
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<AuthFallback />}>
      <RegisterClient />
    </Suspense>
  )
}

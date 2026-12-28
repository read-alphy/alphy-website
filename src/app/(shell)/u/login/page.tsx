import { Suspense } from 'react'
import type { Metadata } from 'next'

import { LoginClient } from '@/components/auth/LoginClient'
import { Skeleton } from '@/components/ui/skeleton'

export const metadata: Metadata = {
  title: 'Sign In — Alphy',
  description: 'Sign in to your Alphy account.',
  robots: { index: false, follow: false },
}

function AuthFallback() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-4 py-12 sm:px-6">
      <Skeleton className="h-[420px] w-full rounded-xl" />
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthFallback />}>
      <LoginClient />
    </Suspense>
  )
}

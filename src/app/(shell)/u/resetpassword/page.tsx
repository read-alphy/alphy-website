import { Suspense } from 'react'
import type { Metadata } from 'next'

import { ResetPasswordClient } from '@/components/auth/ResetPasswordClient'
import { Skeleton } from '@/components/ui/skeleton'

export const metadata: Metadata = {
  title: 'Reset Password — Alphy',
  description: 'Reset your Alphy account password.',
  robots: { index: false, follow: false },
}

function AuthFallback() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-4 py-12 sm:px-6">
      <Skeleton className="h-[340px] w-full rounded-xl" />
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<AuthFallback />}>
      <ResetPasswordClient />
    </Suspense>
  )
}

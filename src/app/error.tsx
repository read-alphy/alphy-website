'use client'

import * as React from 'react'
import Link from 'next/link'

import { Button } from '@/components/ui/button'

export interface ErrorPageProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  React.useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="page flex min-h-dvh flex-col justify-center bg-background py-16 text-foreground">
      <h1 className="text-[2.625rem] leading-none sm:text-[4rem]">Something went wrong</h1>
      <p className="mt-6 max-w-[48ch] text-muted-foreground">
        An unexpected error interrupted this page. Try reloading or return to Discover.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-2.5">
        <Button type="button" onClick={reset}>
          Try again
        </Button>
        <Button asChild variant="secondary">
          <Link href="/">Go to Discover</Link>
        </Button>
      </div>
    </div>
  )
}

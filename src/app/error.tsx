'use client'

import * as React from 'react'
import Link from 'next/link'
import { AlertTriangle, Compass, RefreshCw } from 'lucide-react'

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
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 py-16 text-center text-foreground">
      <div className="mx-auto flex max-w-md flex-col items-center gap-5">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-foreground">
            Something went wrong
          </h1>
          <p className="max-w-[42ch] text-sm leading-relaxed text-muted-foreground">
            An unexpected error interrupted this page. Try reloading or return to Discover.
          </p>
        </div>

        <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
          <Button type="button" onClick={reset}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </Button>
          <Button asChild variant="outline">
            <Link href="/">
              <Compass className="h-4 w-4" aria-hidden="true" />
              Go to Discover
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}

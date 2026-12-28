import * as React from 'react'
import Link from 'next/link'
import { Compass, Globe } from 'lucide-react'

import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 py-16 text-center text-foreground">
      <div className="mx-auto flex max-w-md flex-col items-center gap-5">
        <Link
          href="/"
          aria-label="Alphy home"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
        >
          <svg
            viewBox="0 0 32 32"
            fill="none"
            className="h-6 w-6"
            aria-hidden="true"
          >
            <path
              d="M16 4L5.5 26.5h4.2l2.4-5.4h7.8l2.4 5.4h4.2L16 4zm-2.3 13.5L16 12.1l2.3 5.4h-4.6z"
              fill="currentColor"
            />
          </svg>
        </Link>

        <div className="space-y-2">
          <p className="font-mono text-xs font-medium uppercase tracking-widest text-muted-foreground">
            404
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
            Page not found
          </h1>
          <p className="max-w-[40ch] text-sm leading-relaxed text-muted-foreground">
            This page does not exist, or the link is private.
          </p>
        </div>

        <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
          <Button asChild>
            <Link href="/">
              <Compass className="h-4 w-4" aria-hidden="true" />
              Go to Discover
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/explore">
              <Globe className="h-4 w-4" aria-hidden="true" />
              Browse Explore
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}

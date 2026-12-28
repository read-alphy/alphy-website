import * as React from 'react'
import Link from 'next/link'
import { Compass, Globe } from 'lucide-react'

import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 py-16 text-center text-foreground">
      <div className="mx-auto flex max-w-md flex-col items-center gap-5">
        <Link href="/" className="flex items-center gap-2">
          <img
            src="/img/ALPHY_BG_REMOVED_DARK.png"
            alt="Alphy"
            className="h-9 w-9 object-contain dark:hidden"
          />
          <img
            src="/img/ALPHY_BG_REMOVED_LIGHT.png"
            alt="Alphy"
            className="hidden h-9 w-9 object-contain dark:block"
          />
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

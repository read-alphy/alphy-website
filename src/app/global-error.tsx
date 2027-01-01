'use client'

import { BrandTile } from '@/components/shell/BrandLogo'
import * as React from 'react'

import '@/globals.css'

export interface GlobalErrorProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  React.useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <html lang="en">
      <body className="page flex min-h-dvh flex-col justify-center bg-background py-16 font-sans text-foreground antialiased">
        <div className="flex flex-col items-start gap-7">
          <BrandTile />
          <div className="space-y-2">
            <h1 className="text-[2.625rem] leading-none sm:text-[4rem]">
              Something went wrong
            </h1>
            <p className="max-w-[42ch] text-sm leading-relaxed text-muted-foreground">
              Alphy hit an unexpected error while loading the page.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-[42px] items-center justify-center rounded-md bg-primary px-4 text-sm text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Try again
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              className="inline-flex h-[42px] items-center justify-center rounded-md border border-input bg-background px-4 text-sm text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              Go to Discover
            </a>
          </div>
        </div>
      </body>
    </html>
  )
}

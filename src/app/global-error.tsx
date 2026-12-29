'use client'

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
      <body className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 py-16 text-center font-sans text-foreground antialiased">
        <div className="mx-auto flex max-w-md flex-col items-center gap-5">
          <img
            src="/img/ALPHY_BG_REMOVED_DARK.png"
            alt="Alphy"
            className="h-9 w-9 object-contain"
          />
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              Something went wrong
            </h1>
            <p className="max-w-[42ch] text-sm leading-relaxed text-muted-foreground">
              Alphy hit an unexpected error while loading the page.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
            >
              Try again
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              Go to Discover
            </a>
          </div>
        </div>
      </body>
    </html>
  )
}

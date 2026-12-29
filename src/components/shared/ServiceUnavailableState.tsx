'use client'

import * as React from 'react'
import { CloudOff, Loader2, RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export interface ServiceUnavailableStateProps {
  title?: string
  detail?: string | null
  onRetry?: () => void
  isRetrying?: boolean
}

export function ServiceUnavailableState({
  title = 'Service temporarily unavailable',
  detail,
  onRetry,
  isRetrying = false,
}: ServiceUnavailableStateProps) {
  const message =
    detail && detail.trim().length > 0
      ? detail.trim()
      : 'Alphy could not reach the server right now. Try again in a moment.'

  return (
    <Card className="mx-auto max-w-lg border-border/80 bg-card">
      <CardContent className="flex flex-col items-center gap-4 px-6 py-10 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <CloudOff className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-serif text-xl font-semibold tracking-tight text-foreground">
            {title}
          </h2>
          <p className="max-w-[44ch] text-sm leading-relaxed text-muted-foreground">
            {message}
          </p>
        </div>
        {onRetry ? (
          <Button
            type="button"
            variant="outline"
            onClick={onRetry}
            disabled={isRetrying}
            className="mt-1"
          >
            {isRetrying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Retrying…
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Try again
              </>
            )}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  )
}

'use client'

import * as React from 'react'
import { Loader2, RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/button'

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
    <div className="mx-auto w-full max-w-2xl rounded-xl bg-secondary px-6 py-8 sm:p-12">
      <h2 className="h-sec">{title}</h2>
      <p className="mt-2 max-w-[48ch] text-muted-foreground">{message}</p>
      {onRetry ? (
        <Button
          type="button"
          variant="outline"
          onClick={onRetry}
          disabled={isRetrying}
          className="mt-8"
        >
          {isRetrying ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw aria-hidden="true" />
          )}
          {isRetrying ? 'Retrying…' : 'Try again'}
        </Button>
      ) : null}
    </div>
  )
}

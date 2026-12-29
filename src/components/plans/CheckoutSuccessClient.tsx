'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Loader2, RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useAuth } from '@/providers/auth-provider'

export function CheckoutSuccessClient() {
  const { user, isAuthReady, credits, creditBreakdown, refreshCredits } = useAuth()
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const lastUser = useRef<string | null>(null)

  const refresh = useCallback(async () => {
    setState('loading')
    const status = await refreshCredits(true)
    if (lastUser.current === user?.uid) setState(status ? 'ready' : 'error')
  }, [refreshCredits, user?.uid])

  useEffect(() => {
    if (!user) {
      lastUser.current = null
    } else if (lastUser.current !== user.uid) {
      lastUser.current = user.uid
      void refresh()
    }
  }, [user, refresh])

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6 px-5 py-12 sm:px-6 sm:py-20">
      <h1 className="font-serif text-4xl font-semibold tracking-tight">After checkout</h1>
      {!isAuthReady ? (
        <p role="status">Loading account…</p>
      ) : user ? (
        <>
          <div className="space-y-4 border-y py-6">
            <div aria-live="polite" className="space-y-2">
              {state === 'loading' ? (
                <p className="flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" />
                  Checking balance…
                </p>
              ) : state === 'error' ? (
                <p role="alert">Could not update your balance. Try again.</p>
              ) : (
                <>
                  <h2 className="text-sm text-muted-foreground">Available balance</h2>
                  <p className="text-3xl font-semibold tabular-nums">
                    {Math.floor(credits).toLocaleString()} min
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {Math.floor(creditBreakdown.topup).toLocaleString()} min top-up
                    {creditBreakdown.subscription > 0 &&
                      ` · ${Math.floor(creditBreakdown.subscription).toLocaleString()} min plan`}
                  </p>
                </>
              )}
            </div>
            <Button
              variant="outline"
              className="min-h-11"
              onClick={refresh}
              disabled={state === 'loading'}
            >
              <RefreshCw />
              Refresh balance
            </Button>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild className="min-h-11">
              <Link href="/submit">
                Submit media
                <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="ghost" className="min-h-11">
              <Link href="/myhub">My library</Link>
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">Sign in to view your credit balance.</p>
          <Button asChild className="min-h-11">
            <Link href="/u/login?next=/plans/checkout/success">
              Sign in
              <ArrowRight />
            </Link>
          </Button>
        </>
      )}
    </div>
  )
}

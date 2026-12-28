'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, Coins, Loader2, Minus, Plus } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { createCreditCheckout, createSubscriptionCheckout } from '@/lib/api/endpoints'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'

const MAX_PACKS = 50
const HOURS_PER_PACK = 5
const PRICE_PER_PACK = 5

function validQuantity(value: number) {
  return Number.isInteger(value) && value >= 1 && value <= MAX_PACKS
}

export function PlansClient() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto my-12 h-80 w-5/6 max-w-5xl" />}>
      <PlanOptions />
    </Suspense>
  )
}

function PlanOptions() {
  const router = useRouter()
  const query = useSearchParams()
  const { user, credits, tier, isAuthReady, isStatusLoading, isStatusError } = useAuth()
  const { toast } = useToast()

  const initial = Number(query.get('quantity'))
  const [draft, setDraft] = useState(String(validQuantity(initial) ? initial : 1))
  const [period, setPeriod] = useState<'monthly' | 'yearly'>(
    query.get('period') === 'yearly' ? 'yearly' : 'monthly',
  )
  const [loading, setLoading] = useState<'credits' | 'subscription' | null>(null)

  const quantity = Number(draft)
  const valid = validQuantity(quantity)
  const totalHours = quantity * HOURS_PER_PACK
  const totalPrice = quantity * PRICE_PER_PACK
  const submitting = loading !== null

  const startCheckout = async (kind: 'credits' | 'subscription') => {
    if (submitting || !isAuthReady || (kind === 'credits' && !valid)) return
    if (!user) {
      const next = `/plans?quantity=${valid ? quantity : 1}&period=${period}`
      return router.push(`/u/login?next=${encodeURIComponent(next)}`)
    }
    setLoading(kind)
    try {
      const res =
        kind === 'credits'
          ? await createCreditCheckout({ quantity })
          : await createSubscriptionCheckout({ subscription_period: period })
      if (!res?.url) throw new Error('Checkout link unavailable. Try again.')
      window.location.assign(res.url)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Try again.'
      toast({ title: 'Checkout failed', description: message, variant: 'destructive' })
      setLoading(null)
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-5 py-8 sm:px-8 sm:py-14">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
          Credits and plans
        </h1>
        {user && (
          <p className="inline-flex items-center gap-2 text-sm font-medium">
            <Coins className="h-4 w-4 text-primary" />
            {isStatusLoading
              ? 'Checking balance…'
              : isStatusError
                ? 'Balance unavailable'
                : `${Math.floor(credits).toLocaleString()} min available`}
          </p>
        )}
      </header>

      <div className="grid gap-8 xl:grid-cols-[1.2fr_1fr] xl:gap-10">
        <section className="min-w-0 space-y-6 rounded-2xl border bg-card p-5 sm:p-7">
          <div className="space-y-2">
            <h2 className="font-serif text-3xl font-semibold tracking-tight">Pay as you go</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Each $5 pack adds 5 hours of transcription.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Credit packs">
            {[1, 3, 6].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => setDraft(String(count))}
                disabled={submitting}
                aria-pressed={quantity === count}
                className="flex flex-col items-center rounded-xl border px-1 py-3 text-sm transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground"
              >
                <span className="font-semibold">{count * HOURS_PER_PACK} h</span>
                <span className="mt-1 text-xs">${count * PRICE_PER_PACK}</span>
              </button>
            ))}
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="packs" className="text-sm font-medium">
                Number of packs
              </label>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-11"
                  onClick={() => setDraft(String(quantity - 1))}
                  disabled={!valid || quantity <= 1 || submitting}
                  aria-label="Decrease pack quantity"
                >
                  <Minus />
                </Button>
                <Input
                  type="number"
                  id="packs"
                  inputMode="numeric"
                  min={1}
                  max={MAX_PACKS}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  aria-invalid={!valid}
                  disabled={submitting}
                  className="h-11 w-16 text-center text-base tabular-nums"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-11"
                  onClick={() => setDraft(String(quantity + 1))}
                  disabled={!valid || quantity >= MAX_PACKS || submitting}
                  aria-label="Increase pack quantity"
                >
                  <Plus />
                </Button>
              </div>
            </div>
            {!valid && (
              <p className="mt-2 text-sm text-destructive" role="alert">
                Enter a whole number from 1 to {MAX_PACKS}.
              </p>
            )}
          </div>

          <div
            className="flex flex-wrap items-center justify-between gap-2 border-t pt-5"
            aria-live="polite"
          >
            <span className="text-sm text-muted-foreground">
              {valid ? `${totalHours.toLocaleString()} hours` : 'Total'}
            </span>
            <span className="font-semibold tabular-nums">{valid ? `$${totalPrice} USD` : '—'}</span>
          </div>
          <Button
            className="h-11 w-full"
            onClick={() => startCheckout('credits')}
            disabled={submitting || !valid}
          >
            {loading === 'credits' ? (
              <>
                <Loader2 className="animate-spin" />
                Opening checkout…
              </>
            ) : (
              <>
                {user ? 'Buy credits' : 'Sign in to buy credits'}
                <ArrowRight />
              </>
            )}
          </Button>
        </section>

        <section className="flex min-w-0 flex-col gap-6 border-t py-6 xl:border-none xl:py-7">
          <div className="space-y-2">
            <h2 className="flex flex-wrap items-center gap-2 font-serif text-3xl font-semibold tracking-tight">
              Pro Pass
              {user && tier !== 'free' && (
                <Badge className="font-sans capitalize" variant="secondary">
                  {tier}
                </Badge>
              )}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Get 20 hours of transcription per billing period.
            </p>
          </div>
          <div
            role="group"
            aria-label="Billing interval"
            className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1"
          >
            {(['monthly', 'yearly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                aria-pressed={period === p}
                disabled={submitting}
                className="min-h-11 rounded-lg text-sm font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm"
              >
                {p === 'monthly' ? 'Monthly' : 'Yearly'}
              </button>
            ))}
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Check the {period} price at checkout before you pay. You can cancel in your account.
          </p>
          <Button
            variant="outline"
            className="mt-auto h-11 w-full"
            onClick={() => startCheckout('subscription')}
            disabled={submitting}
          >
            {loading === 'subscription' ? (
              <>
                <Loader2 className="animate-spin" />
                Opening checkout…
              </>
            ) : (
              <>
                {user ? 'Review Pro Pass' : 'Sign in for Pro Pass'}
                <ArrowRight />
              </>
            )}
          </Button>
        </section>
      </div>
    </div>
  )
}

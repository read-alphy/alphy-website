'use client'

import Link from 'next/link'
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, Check, Coins, Loader2, ShieldCheck } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { createCreditCheckout } from '@/lib/api/endpoints'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'
import type { OutcomePack } from '@/types/api'

const AUTO_REFUND_SLA =
  '100% automatic credit refund if any research run fails or cannot verify citations against the SRT transcript.'

const PACKS: readonly OutcomePack[] = [
  {
    id: 'free_starter',
    name: 'Free Starter',
    price_usd: 0,
    billing_type: 'free',
    reports_included: 1,
    hours_included: 0,
    minutes_included: 0,
    expires: false,
    highlighted: false,
    tagline: 'Try real spoken research with no login or card.',
    features: [
      '1 free Mini Deep Research run (~15–20 talks, 3 playable clips)',
      'Unlimited public dossier reading & timestamp search (0 credits)',
      '±60s raw transcript windows & spoken math checks',
    ],
    cta_label: 'Start free mini run',
  },
  {
    id: 'builder',
    name: 'Builder Pack',
    price_usd: 19,
    billing_type: 'one_time',
    reports_included: 5,
    hours_included: 15,
    minutes_included: 900,
    expires: false,
    highlighted: true,
    tagline: 'Non-expiring pack for founders, PMs, and solo researchers.',
    features: [
      '5 Deep Research reports (or 15 hours of audio ingestion)',
      'Credits never expire — zero leftover token algebra',
      'Markdown, Notion, Readwise & Candid Numbers CSV exports',
      '100% auto-refund on failed runs or broken citations',
    ],
    cta_label: 'Buy Builder Pack — $19',
  },
  {
    id: 'operator',
    name: 'Operator Pack',
    price_usd: 49,
    billing_type: 'one_time',
    reports_included: 20,
    hours_included: 60,
    minutes_included: 3600,
    expires: false,
    highlighted: false,
    tagline: 'Best per-report value for teams shipping weekly briefs.',
    features: [
      '20 Deep Research reports ($2.45/report) or 60 hours of audio',
      'Credits never expire — roll over forever',
      'Team shareable Collection links + all structured exports',
      '100% auto-refund on failed runs or broken citations',
    ],
    cta_label: 'Buy Operator Pack — $49',
  },
]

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
  const { user, credits, isAuthReady, isStatusLoading, isStatusError } = useAuth()
  const { toast } = useToast()

  const selectedPackParam = query.get('pack')
  const [loadingPack, setLoadingPack] = useState<'builder' | 'operator' | null>(null)

  const handleCheckout = async (packId: 'builder' | 'operator') => {
    if (loadingPack !== null || !isAuthReady) return
    if (!user) {
      const next = `/plans?pack=${encodeURIComponent(packId)}`
      return router.push(`/u/login?next=${encodeURIComponent(next)}`)
    }
    setLoadingPack(packId)
    try {
      const res = await createCreditCheckout({ pack_id: packId, quantity: 1 })
      if (!res?.url) throw new Error('Checkout link unavailable. Try again.')
      window.location.assign(res.url)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Try again.'
      toast({ title: 'Checkout failed', description: message, variant: 'destructive' })
      setLoadingPack(null)
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-5 py-8 sm:px-8 sm:py-14">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
              Simple, upfront pricing
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Public reading, timestamp search, and 1 free mini Deep Research run cost 0 credits.
              Outcome Packs never expire and show exact USD prices upfront — never hidden behind
              checkout.
            </p>
          </div>
          {user && (
            <p className="inline-flex items-center gap-2 rounded-lg border bg-card px-3.5 py-2 text-sm font-medium">
              <Coins className="h-4 w-4 text-primary" />
              {isStatusLoading
                ? 'Checking balance…'
                : isStatusError
                  ? 'Balance unavailable'
                  : `${Math.floor(credits).toLocaleString()} min available`}
            </p>
          )}
        </div>

        {/* CF-012: 100% Automatic Credit Refund SLA */}
        <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] px-4 py-3 text-sm">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300" />
          <div>
            <p className="font-semibold text-emerald-950 dark:text-emerald-200">
              100% Auto-Refund Guarantee
            </p>
            <p className="text-xs leading-relaxed text-emerald-900/90 dark:text-emerald-200/85">
              {AUTO_REFUND_SLA}
            </p>
          </div>
        </div>
      </header>

      <section
        aria-label="Outcome packs"
        className="grid gap-5 md:grid-cols-3 md:items-stretch"
      >
        {PACKS.map((pack) => {
          const isSelected = selectedPackParam === pack.id
          const isPaid = pack.id === 'builder' || pack.id === 'operator'
          const isLoading = loadingPack === pack.id
          return (
            <div
              key={pack.id}
              data-pack={pack.id}
              data-selected={isSelected ? 'true' : undefined}
              className={cn(
                'flex flex-col rounded-2xl border bg-card p-6 transition-shadow',
                pack.highlighted || isSelected
                  ? 'border-primary ring-1 ring-primary/25 shadow-sm'
                  : 'border-border',
              )}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-serif text-2xl font-semibold tracking-tight">{pack.name}</h2>
                  {pack.highlighted ? (
                    <Badge className="text-[10px]">Most popular</Badge>
                  ) : isSelected ? (
                    <Badge variant="secondary" className="text-[10px]">
                      Selected
                    </Badge>
                  ) : null}
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{pack.tagline}</p>
              </div>

              <div className="mt-5 border-y py-4">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-serif text-4xl font-semibold tabular-nums text-foreground">
                    ${pack.price_usd}
                  </span>
                  <span className="text-xs font-medium text-muted-foreground">
                    {pack.billing_type === 'free' ? 'forever · no card' : 'USD one-time · never expires'}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-primary">
                  {pack.id === 'free_starter'
                    ? '1 Mini Deep Research run included'
                    : `${pack.reports_included} Deep Research reports · ${pack.hours_included}h audio`}
                </p>
              </div>

              <ul className="my-5 flex-1 space-y-2.5 text-xs leading-relaxed text-foreground/90">
                {pack.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              {isPaid ? (
                <Button
                  type="button"
                  variant={pack.highlighted ? 'default' : 'outline'}
                  className="mt-auto h-11 w-full"
                  disabled={loadingPack !== null}
                  onClick={() => void handleCheckout(pack.id as 'builder' | 'operator')}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="animate-spin" />
                      Opening checkout…
                    </>
                  ) : (
                    <>
                      {user ? pack.cta_label : `Sign in · $${pack.price_usd} USD`}
                      <ArrowRight />
                    </>
                  )}
                </Button>
              ) : (
                <Button asChild variant="outline" className="mt-auto h-11 w-full">
                  <Link href="/">
                    {pack.cta_label}
                    <ArrowRight />
                  </Link>
                </Button>
              )}
            </div>
          )
        })}
      </section>

      <section aria-label="Team and institutional Radar tiers" className="space-y-4 border-t pt-8">
        <div className="space-y-1">
          <h2 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
            Continuous Watchlist & Agency Tiers
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Transparent monthly pricing for recurring client deliverables, white-label Radar briefs,
            and institutional podcast monitoring.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col rounded-2xl border bg-card p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-2xl font-semibold">Agency Tier</h3>
              <Badge variant="outline" className="text-[10px]">
                10 seats
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Client folders, white-label brief links, WebVTT caption manifests, and Monday Client Radar.
            </p>
            <div className="mt-4 border-y py-3.5">
              <span className="font-serif text-4xl font-semibold tabular-nums">$199</span>
              <span className="ml-1.5 text-xs text-muted-foreground">USD / month</span>
            </div>
            <ul className="my-4 flex-1 space-y-2 text-xs text-foreground/90">
              {[
                'Isolated per-client Collection folders & 10 team seats',
                'White-label shareable brief links (/embed/arc/...?mode=brief)',
                'Downloadable WebVTT captions & 9:16 audiogram clip specs',
                'Automated Monday Weekly Client Radar per vertical',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Button asChild variant="outline" className="mt-auto h-11 w-full">
              <a href="mailto:support@alphy.app?subject=Alphy%20Agency%20Tier%20(%24199%2Fmo)">
                Start Agency Tier — $199/mo
                <ArrowRight />
              </a>
            </Button>
          </div>

          <div className="flex flex-col rounded-2xl border bg-card p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-2xl font-semibold">Analyst / Fund Radar</h3>
              <Badge variant="outline" className="text-[10px]">
                50–200 shows
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Continuous watchlists with narrative-shift alerts, filing cross-checks, and Readwise/Notion sync.
            </p>
            <div className="mt-4 border-y py-3.5">
              <span className="font-serif text-4xl font-semibold tabular-nums">$249</span>
              <span className="ml-1.5 text-xs text-muted-foreground">USD / month</span>
            </div>
            <ul className="my-4 flex-1 space-y-2 text-xs text-foreground/90">
              {[
                '50–200 targeted podcast & X Space watchlists (dedup sync)',
                'Weekly narrative-shift alerts & earnings/filing cross-check prompts',
                'Readwise, Notion & structured Candid Numbers CSV pipelines',
                'Invoice-ready institutional billing & multi-analyst seats',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Button asChild variant="outline" className="mt-auto h-11 w-full">
              <a href="mailto:support@alphy.app?subject=Alphy%20Fund%20Radar%20(%24249%2Fmo)">
                Start Fund Radar — $249/mo
                <ArrowRight />
              </a>
            </Button>
          </div>
        </div>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t pt-5 text-xs text-muted-foreground">
        <span>Need to test a real link or private recording first?</span>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/research/sample-ai-pricing-margins" className="font-medium text-primary hover:underline">
            View sample dossier
          </Link>
          <Link href="/submit" className="font-medium text-primary hover:underline">
            Submit media
          </Link>
          <Link href="/myhub" className="font-medium text-primary hover:underline">
            My library
          </Link>
        </div>
      </footer>
    </div>
  )
}

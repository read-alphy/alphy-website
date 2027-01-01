'use client'

import Link from 'next/link'
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, Check, Loader2 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { createCreditCheckout, type PaidPackId } from '@/lib/api/endpoints'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'
import type { OutcomePack } from '@/types/api'

const AUTO_REFUND_SLA =
  '100% automatic credit refund if any research run fails or cannot verify citations against the SRT transcript.'

type Pack = Pick<OutcomePack, 'id' | 'price_usd' | 'reports_included' | 'hours_included'>

// Used when the API does not answer. The live list decides which packs are for sale and at what price.
const FALLBACK_PACKS: readonly Pack[] = [
  { id: 'free_starter', price_usd: 0, reports_included: 1, hours_included: 0 },
  { id: 'starter', price_usd: 5, reports_included: 3, hours_included: 10 },
  { id: 'builder', price_usd: 19, reports_included: 10, hours_included: 35 },
  { id: 'operator', price_usd: 49, reports_included: 30, hours_included: 100 },
]

const REFUND = '100% auto-refund on failed runs or broken citations'

const PACK_COPY: Record<
  'free_starter' | PaidPackId,
  { name: string; tagline: string; features: (pack: Pack) => string[] }
> = {
  free_starter: {
    name: 'Free',
    tagline: 'Search the archive and try cited answers. No card.',
    features: () => [
      '1 free Mini Research run (~15–20 talks, 3 playable clips)',
      'Unlimited reading and timestamp search',
      'Answers in the language you ask in',
    ],
  },
  starter: {
    name: 'Starter Pack',
    tagline: 'Add your first recordings from any supported link.',
    features: (p) => [
      `${p.hours_included} hours of YouTube, X Spaces, podcasts or uploads`,
      `Or ${p.reports_included} Deep Research reports`,
      REFUND,
    ],
  },
  builder: {
    name: 'Builder Pack',
    tagline: 'For founders, PMs and solo researchers.',
    features: (p) => [
      `${p.hours_included} hours of audio or ${p.reports_included} Deep Research reports`,
      'Markdown, Notion, Readwise and CSV exports',
      REFUND,
    ],
  },
  operator: {
    name: 'Operator Pack',
    tagline: 'For teams that ship weekly briefs.',
    features: (p) => [
      `${p.hours_included} hours of audio or ${p.reports_included} Deep Research reports`,
      'Collection links to share with your team, plus all exports',
      REFUND,
    ],
  },
}

function isPaidPack(id: string): id is PaidPackId {
  return id === 'starter' || id === 'builder' || id === 'operator'
}

export function PlansClient({ packs }: { packs?: OutcomePack[] }) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto my-12 h-80 w-5/6 max-w-5xl" />}>
      <PlanOptions packs={packs?.length ? packs : FALLBACK_PACKS} />
    </Suspense>
  )
}

function PlanOptions({ packs }: { packs: readonly Pack[] }) {
  const router = useRouter()
  const query = useSearchParams()
  const { user, credits, isAuthReady, isStatusLoading, isStatusError } = useAuth()
  const { toast } = useToast()

  const selectedPackParam = query.get('pack')
  const [loadingPack, setLoadingPack] = useState<PaidPackId | null>(null)

  const handleCheckout = async (packId: PaidPackId) => {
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
    <div className="page space-y-14 pb-20 pt-10 sm:pb-32 sm:pt-16">
      <header className="space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h1 className="h-page max-w-[24ch]">
            Simple, upfront pricing.{' '}
            <span className="soft">Reading is free. Credits never expire.</span>
          </h1>
          {user && (
            <p className="text-muted-foreground">
              {isStatusLoading
                ? 'Checking balance…'
                : isStatusError
                  ? 'Balance unavailable'
                  : `${Math.floor(credits).toLocaleString()} min available`}
            </p>
          )}
        </div>

        <p className="max-w-[68ch] border-t border-foreground pt-4">
          100% Auto-Refund Guarantee. <span className="soft">{AUTO_REFUND_SLA}</span>
        </p>
      </header>

      <section
        aria-label="Outcome packs"
        className="grid gap-5 md:grid-cols-2 xl:grid-cols-4"
      >
        {packs.map((pack) => {
          const copy = PACK_COPY[pack.id as keyof typeof PACK_COPY]
          if (!copy) return null
          const highlighted = pack.id === 'builder'
          const isSelected = selectedPackParam === pack.id
          const isLoading = loadingPack === pack.id
          return (
            <div
              key={pack.id}
              data-pack={pack.id}
              data-selected={isSelected ? 'true' : undefined}
              className={cn(
                'relative flex flex-col rounded-xl p-6 sm:p-8',
                highlighted || isSelected
                  ? 'border border-primary'
                  : 'border border-transparent bg-secondary',
              )}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-2xl">{copy.name}</h2>
                  {highlighted ? (
                    <Badge className="absolute -top-3 left-6 text-[13px] sm:left-8">Recommended</Badge>
                  ) : isSelected ? (
                    <Badge variant="secondary" className="text-[13px]">
                      Selected
                    </Badge>
                  ) : null}
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground xl:min-h-[3.25em]">{copy.tagline}</p>
              </div>

              <div className="mt-5 border-y border-input py-5">
                <div className="space-y-2">
                  <p className="text-5xl leading-none tabular-nums text-foreground">
                    ${pack.price_usd}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {pack.price_usd === 0 ? 'forever · no card' : 'USD one-time · never expires'}
                  </p>
                </div>
              </div>

              <ul className="my-5 flex-1 space-y-2.5 leading-[1.375rem]">
                {copy.features(pack).map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              {isPaidPack(pack.id) ? (
                <Button
                  type="button"
                  variant={highlighted ? 'default' : 'outline'}
                  className="mt-auto w-full"
                  disabled={loadingPack !== null}
                  onClick={() => isPaidPack(pack.id) && void handleCheckout(pack.id)}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="animate-spin" />
                      Opening checkout…
                    </>
                  ) : (
                    <>
                      {user ? `Buy ${copy.name} · $${pack.price_usd}` : `Sign in · $${pack.price_usd} USD`}
                      <ArrowRight />
                    </>
                  )}
                </Button>
              ) : (
                <Button asChild variant="outline" className="mt-auto w-full">
                  <Link href="/">
                    Start free mini run
                    <ArrowRight />
                  </Link>
                </Button>
              )}
            </div>
          )
        })}
      </section>

      <section aria-label="Team and institutional Radar tiers" className="space-y-8 pt-8">
        <div className="space-y-1">
          <h2 className="h-sec">
            For teams and agencies
          </h2>
          <p className="text-sm text-muted-foreground sm:text-sm">
            Transparent monthly pricing for recurring client deliverables, white-label Radar briefs,
            and institutional podcast monitoring.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col rounded-xl bg-secondary p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-2xl">Agency Tier</h3>
              <Badge variant="outline" className="text-[13px]">
                10 seats
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Client folders, white-label brief links, WebVTT caption manifests, and Monday Client Radar.
            </p>
            <div className="mt-4 border-y border-input py-5">
              <span className="text-5xl leading-none tabular-nums">$199</span>
              <span className="ml-1.5 text-sm text-muted-foreground">USD / month</span>
            </div>
            <ul className="my-4 flex-1 space-y-2.5 leading-[1.375rem]">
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
            <Button asChild variant="outline" className="mt-auto w-full">
              <a href="mailto:support@alphy.app?subject=Alphy%20Agency%20Tier%20(%24199%2Fmo)">
                Start Agency Tier · $199/mo
                <ArrowRight />
              </a>
            </Button>
          </div>

          <div className="flex flex-col rounded-xl bg-secondary p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-2xl">Analyst / Fund Radar</h3>
              <Badge variant="outline" className="text-[13px]">
                50–200 shows
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Continuous watchlists with narrative-shift alerts, filing cross-checks, and Readwise/Notion sync.
            </p>
            <div className="mt-4 border-y border-input py-5">
              <span className="text-5xl leading-none tabular-nums">$249</span>
              <span className="ml-1.5 text-sm text-muted-foreground">USD / month</span>
            </div>
            <ul className="my-4 flex-1 space-y-2.5 leading-[1.375rem]">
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
            <Button asChild variant="outline" className="mt-auto w-full">
              <a href="mailto:support@alphy.app?subject=Alphy%20Fund%20Radar%20(%24249%2Fmo)">
                Start Fund Radar · $249/mo
                <ArrowRight />
              </a>
            </Button>
          </div>
        </div>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t pt-5 text-sm text-muted-foreground">
        <span>Need to test a real link or private recording first?</span>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/yt/_ES8x6_vxqc" className="hover:text-foreground">
            See a sample summary
          </Link>
          <Link href="/submit" className="hover:text-foreground">
            Submit a recording
          </Link>
          <Link href="/myhub" className="hover:text-foreground">
            My library
          </Link>
        </div>
      </footer>
    </div>
  )
}

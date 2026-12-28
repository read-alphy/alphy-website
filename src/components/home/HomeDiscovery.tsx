'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  ArrowUpRight,
  Headphones,
  Loader2,
  Mic,
  Play,
  Radio,
  RefreshCw,
  Sparkles,
  Tv,
  Upload,
} from 'lucide-react'

import { ArcCard } from '@/components/shared/ArcCard'
import { ArchiveSearch } from '@/components/shared/ArchiveSearch'
import { SourceCard } from '@/components/shared/SourceCard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createResearchRun } from '@/lib/api/endpoints'
import { CURATED_ARCS } from '@/lib/curated-arcs'
import { getSourceTypeMeta } from '@/lib/media-url'
import type { PlaylistShallow, SourceShallow, StatsResponse } from '@/types/api'

const momentsHref = (term: string) => '/explore?q=' + encodeURIComponent(term) + '&tab=moments'
const STARTER_GOALS = [
  'AI pricing, inference margins, and outcome-based packaging',
  'Grid-scale battery economics and AI power demand',
  'Edge compute latency and AI safety evaluations',
] as const

export function HeroOmnibar() {
  const router = useRouter()
  const [goal, setGoal] = useState('')
  const [runningGoal, setRunningGoal] = useState(false)
  const [goalError, setGoalError] = useState<string | null>(null)
  const [value, setValue] = useState('')

  const runMiniResearch = async (promptText: string) => {
    const trimmed = promptText.trim()
    if (trimmed.length < 4 || runningGoal) return
    setGoalError(null)
    setRunningGoal(true)
    try {
      const run = await createResearchRun({ goal_prompt: trimmed, mode: 'mini', is_public: true })
      router.push(`/research/${encodeURIComponent(run.id)}`)
    } catch (err) {
      setGoalError(err instanceof Error ? err.message : 'Could not start research run. Try again.')
      setRunningGoal(false)
    }
  }

  return (
    <header className="relative isolate overflow-hidden border-b border-border bg-[#f4f2fc] dark:bg-[#19182a]">
      <div aria-hidden className="soundscape" />
      <div className="mx-auto max-w-[1240px] px-5 pb-9 pt-10 sm:px-9 sm:py-14 xl:px-14 xl:py-16">
        <div className="max-w-2xl md:w-[76%] xl:w-[68%]">
          <h1 className="font-serif text-[clamp(2.4rem,4vw,3.9rem)] font-medium leading-[1.05] tracking-[-.045em]">
            Research real <em className="whitespace-nowrap text-primary">spoken talks.</em>
          </h1>
          <p className="mb-5 mt-3 max-w-[52ch] text-[15px] leading-relaxed text-foreground/80 sm:text-lg">
            Ask a goal. Alphy scans talks, checks spoken math against SRT transcripts, and returns a
            60-second brief with 3 playable clips.
          </p>

          {/* CF-003: Goal-First H1 Free Mini Deep Research Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void runMiniResearch(goal)
            }}
            className="mb-3 rounded-2xl border border-primary/25 bg-background/95 p-3 shadow-sm backdrop-blur"
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={goal}
                onChange={(e) => {
                  setGoal(e.target.value)
                  if (goalError) setGoalError(null)
                }}
                aria-label="What are you trying to figure out or build?"
                placeholder="What are you trying to figure out or build?"
                disabled={runningGoal}
                className="h-11 flex-1 border-0 bg-transparent text-sm shadow-none focus-visible:ring-1"
              />
              <Button
                type="submit"
                disabled={runningGoal || goal.trim().length < 4}
                className="h-11 shrink-0 gap-1.5 px-5"
              >
                {runningGoal ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Scanning…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Run free mini research
                  </>
                )}
              </Button>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-[11px] text-muted-foreground">
              <span>Free mini run · ~15–20 talks · 3 playable clips · No login or card</span>
              <Link
                href="/research/sample-ai-pricing-margins"
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                View sample dossier
                <ArrowUpRight className="size-3.5" />
              </Link>
            </div>
            {goalError ? (
              <p role="alert" className="mt-2 text-xs text-destructive">
                {goalError}
              </p>
            ) : null}
          </form>

          <div className="mb-6 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="text-muted-foreground">Starter goals:</span>
            {STARTER_GOALS.map((starter) => (
              <button
                key={starter}
                type="button"
                disabled={runningGoal}
                onClick={() => {
                  setGoal(starter)
                  void runMiniResearch(starter)
                }}
                className="rounded-full border border-border bg-background/80 px-2.5 py-1 text-left font-medium text-foreground/85 transition-colors hover:border-primary/40 hover:text-primary"
              >
                {starter}
              </button>
            ))}
          </div>

          <div className="space-y-2 border-t border-border/60 pt-4">
            <p className="text-xs font-medium text-muted-foreground">
              Or search exact spoken quotes & paste a single link
            </p>
            <ArchiveSearch
              value={value}
              onChange={setValue}
              onSearch={(term) => router.push(term ? momentsHref(term) : '/explore')}
            />
            {!value && (
              <div className="mt-2 flex flex-wrap items-center gap-x-4 text-xs font-medium sm:text-[13px]">
                <span className="text-muted-foreground">Try</span>
                {['Memory', 'Climate', 'AI safety'].map((term) => (
                  <Link
                    key={term}
                    href={momentsHref(term)}
                    className="inline-flex min-h-9 items-center gap-1 hover:text-primary hover:underline"
                  >
                    {term}
                    <ArrowUpRight className="size-3.5 text-primary" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

export interface HomeDiscoveryProps {
  stats: StatsResponse | null
  sources: SourceShallow[]
  playlists: PlaylistShallow[]
  apiUnavailable: boolean
}

const platforms = { yt: Play, ap: Headphones, sp: Radio, tw: Tv, x: Mic, up: Upload }

function Heading({ title, href, link }: { title: string; href: string; link: string }) {
  return (
    <div className="mb-5 flex items-center justify-between gap-3">
      <h2 className="font-serif text-[clamp(1.35rem,6.6vw,1.65rem)] font-semibold leading-tight tracking-tight sm:text-[2rem]">
        {title}
      </h2>
      <Link
        href={href}
        className="inline-flex min-h-10 shrink-0 items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline"
      >
        {link}
        <ArrowRight className="size-4" />
      </Link>
    </div>
  )
}

export function HomeDiscovery({ stats, sources, playlists, apiUnavailable }: HomeDiscoveryProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [refreshing, startTransition] = useTransition()

  useEffect(() => {
    if (sources.length > 0) {
      queryClient.setQueryData(['home-sources-seed'], sources)
    }
  }, [queryClient, sources])
  const arcs = playlists.length
    ? playlists
    : CURATED_ARCS.map(({ arc_id: uid, name, thumbnail_url }) => ({ uid, name, thumbnail_url }))
  const counts = [
    [stats?.public_sources_count, stats?.public_sources_count === 1 ? 'summary' : 'summaries'],
    [stats?.public_total_mins, 'minutes transcribed'],
    [stats?.public_arcs_count, stats?.public_arcs_count === 1 ? 'public Arc' : 'public Arcs'],
  ] as const

  return (
    <div className="mx-auto max-w-[1240px] space-y-10 px-5 py-8 sm:space-y-14 sm:px-9 sm:py-12 xl:px-14">
      {sources.length > 0 && (
        <section aria-label="Featured summaries">
          <Heading title="Featured summaries" href="/explore?tab=sources" link="Explore all" />
          <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
            {sources.map((s) => (
              <SourceCard key={s.source_type + s.source_id} source={s} />
            ))}
          </div>
        </section>
      )}
      <section aria-label="Curated Arcs">
        <Heading title="Curated Arcs" href="/explore?tab=arcs" link="All Arcs" />
        <div className={arcs.length === 1 ? 'block' : 'grid gap-4 sm:grid-cols-3 sm:gap-6'}>
          {arcs.slice(0, 3).map((arc) => (
            <ArcCard key={arc.uid} arc={arc} wide={arcs.length === 1} />
          ))}
        </div>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          An Arc groups recordings so you can ask questions across them.{' '}
          <Link href="/arc/createArc" className="font-semibold text-primary hover:underline">
            Create an Arc
          </Link>
        </p>
      </section>
      {!sources.length && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-y py-5">
          <p role="status" className="text-sm">
            {apiUnavailable
              ? 'The archive is unavailable. Try again in a moment.'
              : 'Add a recording to get the first summary.'}
          </p>
          {apiUnavailable ? (
            <Button
              variant="outline"
              disabled={refreshing}
              onClick={() => startTransition(() => router.refresh())}
            >
              <RefreshCw className={refreshing ? 'animate-spin' : ''} />
              Retry
            </Button>
          ) : (
            <Button asChild>
              <Link href="/submit">Add a recording</Link>
            </Button>
          )}
        </div>
      )}
      <section aria-label="Browse by platform">
        <Heading title="Browse by platform" href="/submit" link="Submit" />
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {(Object.keys(platforms) as Array<keyof typeof platforms>).map((type) => {
            const Icon = platforms[type]
            return (
              <Link
                key={type}
                href={type === 'up' ? '/submit' : '/explore?type=' + type + '&tab=sources'}
                className="inline-flex min-h-10 items-center gap-2 text-sm font-medium hover:text-primary"
              >
                <Icon className="size-4 text-primary" />
                {getSourceTypeMeta(type).label}
              </Link>
            )
          })}
        </div>
      </section>
      {stats && (
        <footer
          aria-label="Archive statistics"
          className="flex flex-wrap gap-x-6 gap-y-2 border-t pt-6 text-xs text-muted-foreground"
        >
          {counts.map(
            ([count, label]) =>
              count != null &&
              count > 0 && (
                <span key={label}>
                  <strong className="text-foreground">{count.toLocaleString('en-US')}</strong> {label}
                </span>
              ),
          )}
        </footer>
      )}
    </div>
  )
}

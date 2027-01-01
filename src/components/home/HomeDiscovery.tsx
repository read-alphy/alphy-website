'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Loader2, RefreshCw } from 'lucide-react'

import { ArcCard } from '@/components/shared/ArcCard'
import { Cover } from '@/components/shared/Cover'
import { PlatformIcon } from '@/components/shared/PlatformIcon'
import { SourceCard } from '@/components/shared/SourceCard'
import { Button } from '@/components/ui/button'
import { useMediaLookup } from '@/hooks/use-media-lookup'
import { createResearchRun } from '@/lib/api/endpoints'
import { CURATED_ARCS } from '@/lib/curated-arcs'
import {
  exploreArcsInfiniteQuery,
  explorePlatformInfiniteQuery,
  exploreShelvesQuery,
} from '@/lib/explore-shelves'
import { SAMPLE_SOURCE } from '@/lib/sample-source'
import { useAuthSession } from '@/providers/auth-provider'
import type { PlaylistShallow, SourceShallow, StatsResponse } from '@/types/api'

const RESEARCH_STAGES = [
  'Scanning talks',
  'Reading transcripts…',
  'Verifying clips…',
] as const

export function Hero() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [value, setValue] = useState('')
  const [running, setRunning] = useState(false)
  const [stageIdx, setStageIdx] = useState(0)
  const [openWhenReady, setOpenWhenReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lookup = useMediaLookup(value)
  const destination = lookup && !lookup.pending ? lookup.href : null

  useEffect(() => {
    if (!running) {
      setStageIdx(0)
      return
    }
    const t1 = window.setTimeout(() => setStageIdx(1), 2200)
    const t2 = window.setTimeout(() => setStageIdx(2), 5500)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [running])

  // Keep Enter on a newly pasted link tied to that link while the check runs.
  useEffect(() => {
    if (openWhenReady && destination) {
      setOpenWhenReady(false)
      router.push(destination)
    }
  }, [openWhenReady, destination, router])

  const submit = async () => {
    if (lookup) {
      lookup.flush()
      if (destination) router.push(destination)
      else setOpenWhenReady(true)
      return
    }
    const goal = value.trim()
    if (goal.length < 4 || running) return
    setError(null)
    setRunning(true)
    try {
      const run = await createResearchRun(
        { goal_prompt: goal, mode: 'mini', is_public: true },
        { asyncRun: true },
      )
      queryClient.setQueryData(['research-run', run.id], run)
      router.push(`/research/${encodeURIComponent(run.id)}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start research run. Try again.')
      setRunning(false)
    }
  }

  const busy = running || lookup?.pending
  return (
    <header className="page py-14 sm:py-24 lg:pb-24 lg:pt-[6.5rem]">
      <h1 className="mb-10 max-w-[21ch] text-[2.625rem] leading-none sm:text-[4rem]">
        Research real spoken talks.{' '}
        <span className="soft">Get a 60-second brief with 3 playable clips.</span>
      </h1>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
        className="max-w-[38.75rem]"
      >
        <div className="flex flex-col rounded-xl border border-input bg-background p-1 transition-colors focus-within:border-primary sm:flex-row">
          <input
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setError(null)
              setOpenWhenReady(false)
            }}
            type="text"
            autoComplete="off"
            aria-label="What are you trying to figure out or build?"
            placeholder="What are you trying to figure out or build?"
            disabled={running}
            className="h-[52px] min-w-0 shrink-0 bg-transparent px-4 sm:flex-1 sm:shrink outline-none placeholder:text-muted-foreground sm:pl-5"
          />
          <Button type="submit" size="lg" disabled={running || value.trim().length < 4}>
            {busy && <Loader2 className="animate-spin" />}
            {running
              ? RESEARCH_STAGES[stageIdx]
              : lookup
                ? lookup.pending
                  ? 'Checking link'
                  : lookup.action
                : 'Run free mini research'}
          </Button>
        </div>
        {error ? (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {error}
          </p>
        ) : lookup ? (
          <p role="status" className="mt-4 text-sm text-muted-foreground [overflow-wrap:anywhere]">
            {lookup.media.platformName} · {lookup.description}
          </p>
        ) : (
          <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
            <span>Free mini run · No login or card</span>
            <Link href={SAMPLE_SOURCE.href} className="transition-colors hover:text-foreground">
              See a sample summary →
            </Link>
          </p>
        )}
      </form>
    </header>
  )
}

const PLATFORMS = [
  ['yt', 'YouTube'],
  ['ap', 'Apple Podcasts'],
  ['sp', 'X Spaces'],
  ['x', 'X Video'],
  ['tw', 'Twitch'],
  ['up', 'Audio files'],
] as const

export function Platforms() {
  const queryClient = useQueryClient()
  const { user } = useAuthSession()

  const prefetchPlatform = (type: (typeof PLATFORMS)[number][0]) => {
    if (type === 'up') return
    void queryClient.prefetchInfiniteQuery(explorePlatformInfiniteQuery(user?.uid, type))
  }

  return (
    <section aria-label="Browse by platform" className="page">
      <div className="grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-3 lg:grid-cols-6">
        {PLATFORMS.map(([type, label]) => (
          <Link
            key={type}
            href={type === 'up' ? '/submit' : `/explore?type=${type}&tab=sources`}
            onPointerEnter={() => prefetchPlatform(type)}
            onFocus={() => prefetchPlatform(type)}
            className="flex h-[4.75rem] items-center justify-center gap-2.5 bg-background text-muted-foreground transition-colors hover:text-foreground sm:h-[6.5rem] sm:text-lg"
          >
            <PlatformIcon type={type} className="size-5 sm:size-6" />
            {label}
          </Link>
        ))}
      </div>
    </section>
  )
}

export interface SampleSummary {
  title: string
  creator: string
  mins: number
  takeaways: string[]
}

export interface HomeDiscoveryProps {
  stats: StatsResponse | null
  sources: SourceShallow[]
  playlists: PlaylistShallow[]
  sample: SampleSummary | null
  apiUnavailable: boolean
}

export function HomeDiscovery({
  stats,
  sources,
  playlists,
  sample,
  apiUnavailable,
}: HomeDiscoveryProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { user } = useAuthSession()
  const [refreshing, startTransition] = useTransition()

  const prefetchArcs = () => void queryClient.prefetchInfiniteQuery(exploreArcsInfiniteQuery(user?.uid))
  const prefetchExplore = () => void queryClient.prefetchQuery(exploreShelvesQuery(user?.uid))

  const arcs: PlaylistShallow[] = playlists.length
    ? playlists
    : CURATED_ARCS.map(({ arc_id: uid, name, thumbnail_url }) => ({ uid, name, thumbnail_url }))
  const count = stats?.public_sources_count

  return (
    <div className="page space-y-20 pb-20 pt-20 sm:space-y-32 sm:pb-32 sm:pt-32">
      <section aria-labelledby="home-arcs">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <h2 id="home-arcs" className="h-sec max-w-[24em]">
            Ask a whole series at once.{' '}
            <span className="soft">
              An Arc groups recordings so you can question all of them together.
            </span>
          </h2>
          <Button asChild variant="secondary">
            <Link href="/explore?tab=arcs" onPointerEnter={prefetchArcs} onFocus={prefetchArcs}>
              All Arcs
            </Link>
          </Button>
        </div>
        <div className="mt-8 grid gap-4 sm:mt-10 sm:grid-cols-2 lg:grid-cols-3">
          {arcs.slice(0, 6).map((arc, i) => (
            <ArcCard key={arc.uid} arc={arc} priority={i < 3} />
          ))}
        </div>
      </section>

      {sample && (
        <section
          aria-labelledby="home-sample"
          className="grid gap-9 lg:grid-cols-[5fr_8fr] lg:items-start lg:gap-16"
        >
          <h2 id="home-sample" className="h-sec">
            Start with the summary.{' '}
            <span className="soft">Then check it against the words that were spoken.</span>
          </h2>
          <Link
            href={SAMPLE_SOURCE.href}
            className="group grid gap-7 rounded-xl bg-secondary p-6 sm:grid-cols-[2fr_3fr]"
          >
            <Cover
              src={SAMPLE_SOURCE.image}
              seed={SAMPLE_SOURCE.id}
              className="aspect-video w-full rounded-lg object-cover"
            />
            <div>
              <p className="text-sm text-muted-foreground">
                YouTube · {sample.mins} min · {sample.creator}
              </p>
              <h3 className="mb-4 mt-1.5 text-2xl leading-7 transition-colors group-hover:text-primary">
                {sample.title}
              </h3>
              <ul>
                {sample.takeaways.map((point) => (
                  <li key={point} className="border-t border-input py-3 leading-[1.375rem]">
                    {point}
                  </li>
                ))}
              </ul>
              <p className="border-t border-input pt-3 text-muted-foreground">Open the summary →</p>
            </div>
          </Link>
        </section>
      )}

      <section aria-labelledby="home-recent">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <h2 id="home-recent" className="h-sec">
            Recently added.{' '}
            <span className="soft">
              {count ? `${count.toLocaleString('en-US')} recordings are open to read.` : 'Open to everyone.'}
            </span>
          </h2>
          <Button asChild variant="secondary">
            <Link
              href="/explore?tab=sources"
              onPointerEnter={prefetchExplore}
              onFocus={prefetchExplore}
            >
              Explore all
            </Link>
          </Button>
        </div>
        {sources.length > 0 ? (
          <div className="rows mt-8">
            {sources.map((s) => (
              <SourceCard key={s.source_type + s.source_id} source={s} />
            ))}
          </div>
        ) : (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-y py-5">
            <p role="status">
              {apiUnavailable
                ? 'The archive is unavailable. Try again in a moment.'
                : 'Add a recording to get the first summary.'}
            </p>
            {apiUnavailable && (
              <Button
                variant="outline"
                disabled={refreshing}
                onClick={() => startTransition(() => router.refresh())}
              >
                <RefreshCw className={refreshing ? 'animate-spin' : ''} />
                Retry
              </Button>
            )}
          </div>
        )}
      </section>

      <section
        aria-labelledby="home-submit"
        className="flex flex-col items-start justify-between gap-8 rounded-xl bg-secondary px-6 py-8 sm:flex-row sm:items-center sm:p-16"
      >
        <div>
          <h2 id="home-submit" className="text-xl leading-[1.625rem]">
            Have a recording of your own?
          </h2>
          <p className="mt-1.5 text-muted-foreground">Paste a link or upload an audio file.</p>
        </div>
        <Button asChild variant="dark">
          <Link href="/submit">Submit a recording</Link>
        </Button>
      </section>
    </div>
  )
}

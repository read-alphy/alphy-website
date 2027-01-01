import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'

import { Hero, HomeDiscovery, Platforms } from '@/components/home/HomeDiscovery'
import { Skeleton } from '@/components/ui/skeleton'
import { getPlaylists, getSourceDetail, getSources, getStats } from '@/lib/api/endpoints'
import { SAMPLE_SOURCE } from '@/lib/sample-source'
import { type PlaylistShallow, type SourceShallow, type StatsResponse } from '@/types/api'

export const revalidate = 120

export const metadata: Metadata = {
  title: { absolute: 'Alphy: Spoken Knowledge Archive & AI Briefs' },
  description:
    'Search spoken moments across podcasts, lectures, and spaces, or turn any supported audio or video link into a structured brief with grounded Q&A.',
}

function HomeDiscoveryFallback() {
  return (
    <div role="status" aria-label="Loading discovery feed" className="page space-y-10 py-20 sm:py-32">
      <Skeleton className="h-8 w-full max-w-lg" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-72 rounded-xl" />
        ))}
      </div>
    </div>
  )
}

async function HomeDiscoverySection() {
  const [statsRes, sourcesRes, playlistsRes, sampleRes] = await Promise.allSettled([
    getStats({ timeoutMs: 3500, next: { revalidate: 120 } }),
    getSources({ limit: 6 }, { timeoutMs: 3500, next: { revalidate: 120 } }),
    getPlaylists({ limit: 6 }, { timeoutMs: 3500, next: { revalidate: 120 } }),
    getSourceDetail(SAMPLE_SOURCE.type, SAMPLE_SOURCE.id, {
      timeoutMs: 3500,
      next: { revalidate: 3600 },
    }),
  ])

  const stats: StatsResponse | null = statsRes.status === 'fulfilled' ? statsRes.value : null
  const sources: SourceShallow[] =
    sourcesRes.status === 'fulfilled' && Array.isArray(sourcesRes.value)
      ? sourcesRes.value
      : []
  const playlists: PlaylistShallow[] =
    playlistsRes.status === 'fulfilled' && Array.isArray(playlistsRes.value)
      ? playlistsRes.value
      : []

  const detail = sampleRes.status === 'fulfilled' ? sampleRes.value : null
  const takeaways = detail?.summaries?.find((s) => s.key_takeaways?.length)?.key_takeaways
  // Send only what the page shows, not the whole transcript.
  const sample =
    detail && takeaways
      ? {
          title: detail.title ?? '',
          creator: detail.creator_name ?? '',
          mins: Math.round(detail.source_mins ?? 0),
          takeaways: takeaways.slice(0, 3),
        }
      : null

  return (
    <HomeDiscovery
      stats={stats}
      sources={sources}
      playlists={playlists}
      sample={sample}
      apiUnavailable={sourcesRes.status === 'rejected'}
    />
  )
}

export default function HomePage() {
  return (
    <>
      <p className="charcoal px-4 py-2.5 text-center text-sm">
        Public summaries and transcripts are free to read.{' '}
        <Link href="/explore" className="underline underline-offset-[3px]">
          Browse the archive
        </Link>
      </p>
      <Hero />
      <Platforms />
      <Suspense fallback={<HomeDiscoveryFallback />}>
        <HomeDiscoverySection />
      </Suspense>
    </>
  )
}

import type { Metadata } from 'next'
import { Suspense } from 'react'

import { HeroOmnibar } from '@/components/home/HeroOmnibar'
import { HomeDiscovery } from '@/components/home/HomeDiscovery'
import { Skeleton } from '@/components/ui/skeleton'
import { getPlaylists, getSources, getStats } from '@/lib/api/endpoints'
import { type PlaylistShallow, type SourceShallow, type StatsResponse } from '@/types/api'

export const revalidate = 120

export const metadata: Metadata = {
  title: 'Alphy — Spoken Knowledge Archive & AI Briefs',
  description:
    'Search spoken moments across podcasts, lectures, and spaces, or turn any supported audio or video link into a structured brief with grounded Q&A.',
}

function HomeDiscoveryFallback() {
  return (
    <div
      role="status"
      aria-label="Loading discovery feed"
      className="mx-auto max-w-[1240px] space-y-10 px-5 py-8 sm:px-9 sm:py-12 xl:px-14"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-8 w-52" />
          <Skeleton className="h-5 w-24" />
        </div>
        <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 sm:gap-y-8 md:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="space-y-2.5">
              <Skeleton className="aspect-video w-full rounded-xl" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-3.5 w-1/2" />
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-5 w-20" />
        </div>
        <div className="grid gap-4 sm:grid-cols-3 sm:gap-6">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-36 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  )
}

async function HomeDiscoverySection() {
  const [statsRes, sourcesRes, playlistsRes] = await Promise.allSettled([
    getStats({ timeoutMs: 3500, next: { revalidate: 120 } }),
    getSources({ limit: 6 }, { timeoutMs: 3500, next: { revalidate: 120 } }),
    getPlaylists({ limit: 3 }, { timeoutMs: 3500, next: { revalidate: 120 } }),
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

  return (
    <HomeDiscovery
      stats={stats}
      sources={sources}
      playlists={playlists}
      apiUnavailable={sourcesRes.status === 'rejected'}
    />
  )
}

export default function HomePage() {
  return (
    <>
      <HeroOmnibar />
      <Suspense fallback={<HomeDiscoveryFallback />}>
        <HomeDiscoverySection />
      </Suspense>
    </>
  )
}

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { ArcDetailClient } from '@/components/arcs/ArcDetailClient'
import { ApiError } from '@/lib/api/client'
import { getPlaylistDetail } from '@/lib/api/endpoints'
import { SITE_URL } from '@/lib/config'
import { getArcThumbnail } from '@/lib/curated-arcs'
import { type PlaylistDetail } from '@/types/api'

type ArcFetchResult =
  | { ok: true; arc: PlaylistDetail }
  | { ok: false; kind: 'not_found' | 'auth_required' | 'error'; message: string }

const INITIAL_ARC_TRACKS_LIMIT = 50

const fetchArc = cache(async (arcId: string): Promise<ArcFetchResult> => {
  try {
    const arc = await getPlaylistDetail(
      arcId,
      { nof_questions: 24, tracks_limit: INITIAL_ARC_TRACKS_LIMIT },
      { auth: 'none', next: { revalidate: 60 }, timeoutMs: 5000 },
    )
    return { ok: true, arc }
  } catch (err: unknown) {
    if (err instanceof ApiError) {
      if (err.isNotFound) {
        return { ok: false, kind: 'not_found', message: err.message }
      }
      if (err.isUnauthorized) {
        return { ok: false, kind: 'auth_required', message: err.message }
      }
      return { ok: false, kind: 'error', message: err.message }
    }
    return {
      ok: false,
      kind: 'error',
      message: err instanceof Error ? err.message : 'Unable to load this Arc right now.',
    }
  }
})

function ArcJsonLd({ arc }: { arc: PlaylistDetail }) {
  const rawThumb = getArcThumbnail(arc)
  const image = rawThumb
    ? /^https?:\/\//.test(rawThumb)
      ? rawThumb
      : `${SITE_URL}${rawThumb.startsWith('/') ? rawThumb : `/${rawThumb}`}`
    : undefined

  const totalTracks = arc.tracks_count ?? arc.tracks.length
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: arc.name || arc.title || 'Alphy Arc',
    description:
      arc.description?.trim() ||
      `Curated collection of ${totalTracks} transcribed episodes on Alphy.`,
    url: `${SITE_URL}/arc/${encodeURIComponent(arc.uid)}`,
    ...(image ? { image } : {}),
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: totalTracks,
      itemListElement: arc.tracks.map((track, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: track.title || track.source?.title || 'Untitled episode',
        url: `${SITE_URL}/${encodeURIComponent(track.source_type)}/${encodeURIComponent(track.source_id)}`,
      })),
    },
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
    />
  )
}

export interface ArcPageProps {
  params: Promise<{ arc_id: string }>
}

export async function generateMetadata({ params }: ArcPageProps): Promise<Metadata> {
  const { arc_id } = await params
  const result = await fetchArc(arc_id)

  if (!result.ok) {
    if (result.kind === 'auth_required') {
      return {
        title: 'Private Arc',
        robots: { index: false, follow: false },
      }
    }
    if (result.kind === 'not_found') {
      return { title: 'Arc Not Found' }
    }
    return { title: 'Arc' }
  }

  const { arc } = result
  const name = arc.name || arc.title || 'Arc'
  const totalTracks = arc.tracks_count ?? arc.tracks.length
  const description =
    arc.description?.trim() ||
    `Ask cross-episode questions and read summaries across ${totalTracks} episodes in ${name}.`
  const thumbnail = getArcThumbnail(arc)
  const canonicalUrl = `${SITE_URL}/arc/${encodeURIComponent(arc.uid)}`

  return {
    title: `${name}: Arc`,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: name,
      description,
      type: 'website',
      url: canonicalUrl,
      ...(thumbnail ? { images: [{ url: thumbnail }] } : {}),
    },
    twitter: {
      card: thumbnail ? 'summary_large_image' : 'summary',
      title: name,
      description,
      ...(thumbnail ? { images: [thumbnail] } : {}),
    },
  }
}

export default async function ArcDetailPage({ params }: ArcPageProps) {
  const { arc_id } = await params
  const result = await fetchArc(arc_id)

  if (!result.ok && result.kind === 'not_found') {
    notFound()
  }

  return (
    <>
      {result.ok ? <ArcJsonLd arc={result.arc} /> : null}
      <ArcDetailClient
        arcId={arc_id}
        initialArc={result.ok ? result.arc : null}
        ssrAuthRequired={!result.ok && result.kind === 'auth_required'}
        ssrError={!result.ok && result.kind === 'error' ? result.message : null}
      />
    </>
  )
}

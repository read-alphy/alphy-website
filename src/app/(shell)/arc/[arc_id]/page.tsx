import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { ArcDetailClient } from '@/components/arcs/ArcDetailClient'
import { ArcJsonLd } from '@/components/arcs/ArcJsonLd'
import { ApiError } from '@/lib/api/client'
import { getPlaylistDetail } from '@/lib/api/endpoints'
import { SITE_URL } from '@/lib/config'
import { getArcThumbnail } from '@/lib/curated-arcs'
import { type PlaylistDetail } from '@/types/api'

type ArcFetchResult =
  | { ok: true; arc: PlaylistDetail }
  | { ok: false; kind: 'not_found' | 'auth_required' | 'error'; message: string }

const fetchArc = cache(async (arcId: string): Promise<ArcFetchResult> => {
  try {
    const arc = await getPlaylistDetail(
      arcId,
      { nof_questions: 24 },
      { auth: 'none', cache: 'no-store', timeoutMs: 5000 },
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
  const description =
    arc.description?.trim() ||
    `Ask cross-episode questions and read summaries across ${arc.tracks.length} episodes in ${name}.`
  const thumbnail = getArcThumbnail(arc)
  const canonicalUrl = `${SITE_URL}/arc/${encodeURIComponent(arc.uid)}`

  return {
    title: `${name} — Arc`,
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

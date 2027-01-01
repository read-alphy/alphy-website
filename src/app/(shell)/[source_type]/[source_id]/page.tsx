import * as React from 'react'
import { type Metadata } from 'next'
import { notFound } from 'next/navigation'

import { SourceSkeleton } from '@/components/source/SourceSkeleton'
import { SourceWorkspace } from '@/components/source/SourceWorkspace'
import { ApiError } from '@/lib/api/client'
import { getSourceDetail } from '@/lib/api/endpoints'
import { SITE_URL } from '@/lib/config'
import { normalizeChapters } from '@/lib/download'
import {
  getExternalSourceUrl,
  getThumbnailUrl,
  isValidSourceType,
  isVideoSource,
} from '@/lib/media-url'
import {
  type SourceDetail,
  type SourceType,
  type SummaryContentShape,
  type SummaryItem,
} from '@/types/api'

interface PageProps {
  params: Promise<{
    source_type: string
    source_id: string
  }>
}

type SsrSourceResult =
  | { kind: 'ok'; source: SourceDetail }
  | { kind: 'not-found' }
  | { kind: 'unauthorized' }
  | { kind: 'error'; message: string }

const fetchPublicSourceCached = React.cache(
  async (
    sourceType: Exclude<SourceType, 'up'>,
    sourceId: string,
  ): Promise<SsrSourceResult> => {
    try {
      const source = await getSourceDetail(sourceType, sourceId, {
        auth: 'none',
        next: { revalidate: 300 },
        timeoutMs: 5000,
      })
      return { kind: 'ok', source }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.isNotFound) {
          return { kind: 'not-found' }
        }
        if (err.isUnauthorized) {
          return { kind: 'unauthorized' }
        }
        return { kind: 'error', message: err.message }
      }
      return {
        kind: 'error',
        message: err instanceof Error ? err.message : 'Unable to reach Alphy right now.',
      }
    }
  },
)

function pickPrimarySummary(source: SourceDetail): SummaryItem | null {
  const summaries = source.summaries ?? []
  if (summaries.length === 0) return null
  const preferredLang = source.lang?.toLowerCase()
  if (preferredLang) {
    const match = summaries.find((s) => s.lang.toLowerCase() === preferredLang)
    if (match) return match
  }
  const en = summaries.find((s) => s.lang.toLowerCase() === 'en')
  return en ?? summaries[0] ?? null
}

function stripMarkdown(input: string): string {
  return input
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#*_`>~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function flattenSummaryContent(content: SummaryContentShape | null | undefined): string {
  const chapters = normalizeChapters(content)
  if (chapters.length === 0) return ''
  const joined = chapters
    .map((ch) => {
      const body = Array.isArray(ch.summary) ? ch.summary.join(' ') : ch.summary || ''
      return [ch.title, body].filter(Boolean).join(' ')
    })
    .join(' ')
  return stripMarkdown(joined)
}

function truncateDescription(text: string, maxLen = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= maxLen) return clean
  const sliced = clean.slice(0, maxLen - 1)
  const lastSpace = sliced.lastIndexOf(' ')
  return `${(lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced).trim()}…`
}

function buildDescription(
  source: SourceDetail,
  summary: SummaryItem | null,
  maxLen: number,
): string {
  const firstTakeaway = summary?.key_takeaways?.find((t) => t && t.trim().length > 0)
  if (firstTakeaway) {
    return truncateDescription(stripMarkdown(firstTakeaway), maxLen)
  }
  const body = flattenSummaryContent(summary?.summary_prettified ?? summary?.summary)
  if (body) {
    return truncateDescription(body, maxLen)
  }
  const creator = source.creator_name ? ` by ${source.creator_name}` : ''
  return truncateDescription(
    `Summary, transcript, and key takeaways for ${source.title?.trim() || 'this source'}${creator}.`,
    maxLen,
  )
}

function toAbsoluteUrl(urlOrPath: string): string {
  if (/^https?:\/\//i.test(urlOrPath)) {
    return urlOrPath
  }
  const normalized = urlOrPath.startsWith('/') ? urlOrPath : `/${urlOrPath}`
  return `${SITE_URL}${normalized}`
}

function toIsoDuration(mins: number | null | undefined): string | undefined {
  if (mins == null || !Number.isFinite(mins) || mins <= 0) return undefined
  const total = Math.round(mins * 60)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `PT${h ? `${h}H` : ''}${m ? `${m}M` : ''}${s || (!h && !m) ? `${s}S` : ''}`
}

function SourceJsonLd({
  source,
  summary,
}: {
  source: SourceDetail
  summary: SummaryItem | null
}) {
  const canonicalUrl = `${SITE_URL}/${source.source_type}/${source.source_id}`
  const title = source.title?.trim() || 'Untitled Source'
  const description = buildDescription(source, summary, 220)
  const thumbnailUrl = toAbsoluteUrl(
    getThumbnailUrl(source.source_type, source.source_id, source.thumbnail),
  )
  const externalUrl = getExternalSourceUrl(source.source_type, source.source_id)
  const duration = toIsoDuration(source.source_mins)
  const inLanguage = summary?.lang || source.lang || undefined
  const author = source.creator_name ? { '@type': 'Person', name: source.creator_name } : undefined

  const graph: Record<string, unknown>[] = [
    {
      '@type': 'Article',
      '@id': `${canonicalUrl}#article`,
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
      headline: title,
      description,
      url: canonicalUrl,
      image: [thumbnailUrl],
      publisher: { '@type': 'Organization', name: 'Alphy', url: SITE_URL },
      ...(author && { author }),
      ...(source.added_ts && { datePublished: source.added_ts }),
      ...((source.updated_at || source.added_ts) && {
        dateModified: source.updated_at || source.added_ts,
      }),
      ...(inLanguage && { inLanguage }),
    },
  ]

  const isVideo = isVideoSource(source.source_type)
  if (isVideo || source.source_type === 'sp' || source.source_type === 'ap') {
    graph.push({
      '@type': isVideo ? 'VideoObject' : 'AudioObject',
      '@id': `${canonicalUrl}#media`,
      name: title,
      description,
      thumbnailUrl: [thumbnailUrl],
      ...(externalUrl && { contentUrl: externalUrl }),
      ...(source.source_type === 'yt' && {
        embedUrl: `https://www.youtube.com/embed/${source.source_id}`,
      }),
      ...(duration && { duration }),
      ...(source.added_ts && { uploadDate: source.added_ts }),
      ...(author && { author }),
      ...(inLanguage && { inLanguage }),
    })
  }

  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(
    /</g,
    '\\u003c',
  )
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { source_type, source_id } = await params

  if (!isValidSourceType(source_type) || !source_id || source_id === '[object Object]') {
    return { title: 'Not Found' }
  }

  if (source_type === 'up') {
    return {
      title: 'Private Upload',
      robots: { index: false, follow: false },
    }
  }

  const result = await fetchPublicSourceCached(source_type, source_id)

  if (result.kind === 'unauthorized') {
    return {
      title: 'Private Source',
      robots: { index: false, follow: false },
    }
  }

  if (result.kind === 'not-found') {
    return { title: 'Source Not Found' }
  }

  if (result.kind === 'error') {
    return { title: 'Source' }
  }

  const { source } = result
  const summary = pickPrimarySummary(source)
  const title = source.title?.trim() || 'Untitled Source'
  const description = buildDescription(source, summary, 160)
  const canonicalUrl = `${SITE_URL}/${source_type}/${source_id}`
  const thumbnailUrl = toAbsoluteUrl(
    getThumbnailUrl(source_type, source_id, source.thumbnail),
  )

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: 'article',
      title,
      description,
      url: canonicalUrl,
      images: [
        {
          url: thumbnailUrl,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [thumbnailUrl],
    },
  }
}

export default async function SourceDetailPage({ params }: PageProps) {
  const { source_type, source_id } = await params

  if (!isValidSourceType(source_type) || !source_id || source_id === '[object Object]') {
    notFound()
  }

  if (source_type === 'up') {
    return (
      <React.Suspense fallback={<SourceSkeleton />}>
        <SourceWorkspace
          key={`up:${source_id}`}
          sourceType="up"
          sourceId={source_id}
          initialSource={null}
          ssrAuthRequired
        />
      </React.Suspense>
    )
  }

  const result = await fetchPublicSourceCached(source_type, source_id)

  if (result.kind === 'not-found') {
    notFound()
  }

  if (result.kind === 'unauthorized') {
    return (
      <React.Suspense fallback={<SourceSkeleton />}>
        <SourceWorkspace
          key={`${source_type}:${source_id}`}
          sourceType={source_type}
          sourceId={source_id}
          initialSource={null}
          ssrAuthRequired={true}
        />
      </React.Suspense>
    )
  }

  if (result.kind === 'error') {
    return (
      <React.Suspense fallback={<SourceSkeleton />}>
        <SourceWorkspace
          key={`${source_type}:${source_id}`}
          sourceType={source_type}
          sourceId={source_id}
          initialSource={null}
          ssrError={result.message}
        />
      </React.Suspense>
    )
  }

  const primarySummary = pickPrimarySummary(result.source)
  // Avoid duplicating raw `summary` in RSC Flight payload when `summary_prettified` is present.
  const compactSource: SourceDetail = result.source.summaries?.length
    ? {
        ...result.source,
        summaries: result.source.summaries.map((item) =>
          item.summary_prettified && item.summary
            ? { ...item, summary: undefined }
            : item,
        ),
      }
    : result.source

  return (
    <>
      <SourceJsonLd source={result.source} summary={primarySummary} />
      <React.Suspense fallback={<SourceSkeleton />}>
        <SourceWorkspace
          key={`${source_type}:${source_id}`}
          sourceType={source_type}
          sourceId={source_id}
          initialSource={compactSource}
        />
      </React.Suspense>
    </>
  )
}

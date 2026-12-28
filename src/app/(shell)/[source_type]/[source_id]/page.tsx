import * as React from 'react'
import { type Metadata } from 'next'
import { notFound } from 'next/navigation'

import { SourceJsonLd } from '@/components/source/SourceJsonLd'
import { SourceSkeleton } from '@/components/source/SourceSkeleton'
import { SourceWorkspace } from '@/components/source/SourceWorkspace'
import { ApiError } from '@/lib/api/client'
import { getSourceDetail } from '@/lib/api/endpoints'
import { SITE_URL } from '@/lib/config'
import { getThumbnailUrl, isValidSourceType } from '@/lib/media-url'
import {
  type ChapterSummary,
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
        cache: 'no-store',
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
  if (!content) return ''
  if (typeof content === 'string') return stripMarkdown(content)
  if (Array.isArray(content)) {
    const joined = content
      .map((item) => {
        if (typeof item === 'string') return item
        const ch = item as ChapterSummary
        const body = Array.isArray(ch.summary) ? ch.summary.join(' ') : ch.summary || ''
        return [ch.title, body].filter(Boolean).join(' ')
      })
      .join(' ')
    return stripMarkdown(joined)
  }
  const joined = Object.values(content)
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

function buildMetaDescription(
  source: SourceDetail,
  summary: SummaryItem | null,
): string {
  const firstTakeaway = summary?.key_takeaways?.find((t) => t && t.trim().length > 0)
  if (firstTakeaway) {
    return truncateDescription(stripMarkdown(firstTakeaway), 160)
  }
  const body = flattenSummaryContent(summary?.summary_prettified ?? summary?.summary)
  if (body) {
    return truncateDescription(body, 160)
  }
  const creator = source.creator_name ? ` by ${source.creator_name}` : ''
  return truncateDescription(
    `Summary, transcript, and key takeaways for ${source.title || 'this source'}${creator}.`,
    160,
  )
}

function toAbsoluteUrl(urlOrPath: string): string {
  if (/^https?:\/\//i.test(urlOrPath)) {
    return urlOrPath
  }
  const normalized = urlOrPath.startsWith('/') ? urlOrPath : `/${urlOrPath}`
  return `${SITE_URL}${normalized}`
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
  const description = buildMetaDescription(source, summary)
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

  return (
    <>
      <SourceJsonLd source={result.source} summary={primarySummary} />
      <React.Suspense fallback={<SourceSkeleton />}>
        <SourceWorkspace
          key={`${source_type}:${source_id}`}
          sourceType={source_type}
          sourceId={source_id}
          initialSource={result.source}
        />
      </React.Suspense>
    </>
  )
}

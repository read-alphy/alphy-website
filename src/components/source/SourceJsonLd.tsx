import { SITE_URL } from '@/lib/config'
import { getExternalSourceUrl, getThumbnailUrl } from '@/lib/media-url'
import {
  type ChapterSummary,
  type SourceDetail,
  type SummaryContentShape,
  type SummaryItem,
} from '@/types/api'

export interface SourceJsonLdProps {
  source: SourceDetail
  summary?: SummaryItem | null
}

const stripMd = (s: string) =>
  s
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#*_`>~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

function flattenSummary(content: SummaryContentShape | null | undefined): string {
  if (!content) return ''
  if (typeof content === 'string') return stripMd(content)
  const items = Array.isArray(content) ? content : Object.values(content)
  return stripMd(
    items
      .map((item) => {
        if (typeof item === 'string') return item
        const ch = item as ChapterSummary
        return [ch.title, Array.isArray(ch.summary) ? ch.summary.join(' ') : ch.summary]
          .filter(Boolean)
          .join(' ')
      })
      .join(' '),
  )
}

function truncate(input: string, max = 220): string {
  const s = input.replace(/\s+/g, ' ').trim()
  if (s.length <= max) return s
  const cut = s.slice(0, max - 1)
  const sp = cut.lastIndexOf(' ')
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).trim()}…`
}

function toIsoDuration(mins: number | null | undefined): string | undefined {
  if (mins == null || !Number.isFinite(mins) || mins <= 0) return undefined
  const total = Math.round(mins * 60)
  const [h, m, s] = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60]
  return `PT${h ? `${h}H` : ''}${m ? `${m}M` : ''}${s || (!h && !m) ? `${s}S` : ''}`
}

export function SourceJsonLd({ source, summary }: SourceJsonLdProps) {
  const canonicalUrl = `${SITE_URL}/${source.source_type}/${source.source_id}`
  const title = source.title?.trim() || 'Untitled Source'
  const description = truncate(
    summary?.key_takeaways?.find((t) => t?.trim()) ||
      flattenSummary(summary?.summary_prettified ?? summary?.summary) ||
      `Summary, transcript, and key takeaways for ${title}${source.creator_name ? ` by ${source.creator_name}` : ''}.`,
  )
  const rawThumb = getThumbnailUrl(source.source_type, source.source_id, source.thumbnail)
  const thumbnailUrl = /^https?:\/\//i.test(rawThumb)
    ? rawThumb
    : `${SITE_URL}${rawThumb.startsWith('/') ? rawThumb : `/${rawThumb}`}`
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

  const isVideo =
    source.source_type === 'yt' || source.source_type === 'tw' || source.source_type === 'x'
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

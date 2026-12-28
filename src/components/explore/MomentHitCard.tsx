import Link from 'next/link'
import * as React from 'react'
import { ArrowUpRight } from 'lucide-react'

import { Cover } from '@/components/shared/Cover'
import { formatSeconds, parseTimeToSeconds } from '@/lib/format-timestamp'
import { getLanguageName } from '@/lib/languages'
import { getSourceTypeMeta, getThumbnailUrl } from '@/lib/media-url'
import { cn } from '@/lib/utils'
import { type SourceType, type SpokenSearchHit } from '@/types/api'

export interface EpisodeMomentGroup {
  key: string
  source_type: SourceType
  source_id: string
  title: string | null
  creator_name: string | null
  thumbnail: string | null
  lang: string | null
  hits: SpokenSearchHit[]
}

export interface EpisodeMomentsCardProps {
  group: EpisodeMomentGroup
  query?: string
  className?: string
}

export function groupMomentsBySource(hits: SpokenSearchHit[]): EpisodeMomentGroup[] {
  const grouped = new Map<string, EpisodeMomentGroup>()
  for (const hit of hits) {
    const key = `${hit.source_type}:${hit.source_id}`
    const existing = grouped.get(key)
    if (existing) {
      existing.hits.push(hit)
      if (!existing.title && hit.title) existing.title = hit.title
      if (!existing.creator_name && hit.creator_name) existing.creator_name = hit.creator_name
      if (!existing.thumbnail && hit.thumbnail) existing.thumbnail = hit.thumbnail
      if (!existing.lang && hit.lang) existing.lang = hit.lang
    } else {
      grouped.set(key, {
        key,
        source_type: hit.source_type,
        source_id: hit.source_id,
        title: hit.title,
        creator_name: hit.creator_name,
        thumbnail: hit.thumbnail,
        lang: hit.lang,
        hits: [hit],
      })
    }
  }
  return Array.from(grouped.values())
}

function highlightExcerpt(text: string, query?: string): React.ReactNode {
  const cleaned = text.trim()
  const terms = query
    ? Array.from(
        new Set(
          query
            .trim()
            .split(/\s+/)
            .map((t) => t.replace(/^["'.,!?;:()]+|["'.,!?;:()]+$/g, ''))
            .filter((t) => t.length >= 2),
        ),
      )
    : []
  if (!terms.length) return cleaned
  const re = new RegExp(
    `(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
    'gi',
  )
  return cleaned.split(re).map((part, i) =>
    terms.some((t) => t.toLowerCase() === part.toLowerCase()) ? (
      <mark
        key={i}
        className="rounded-sm bg-primary/15 px-0.5 font-medium text-foreground dark:bg-primary/25"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    ),
  )
}

function isVideoSource(sourceType: SourceType): boolean {
  return sourceType === 'yt' || sourceType === 'tw' || sourceType === 'x'
}

export function EpisodeMomentsCard({ group, query, className }: EpisodeMomentsCardProps) {
  const meta = getSourceTypeMeta(group.source_type)
  const languageLabel = group.lang ? getLanguageName(group.lang) : null
  const isVideo = isVideoSource(group.source_type)
  const baseHref = `/${encodeURIComponent(group.source_type)}/${encodeURIComponent(group.source_id)}`

  const firstStartSecs = parseTimeToSeconds(group.hits[0]?.start)
  const firstSafeStart = firstStartSecs !== null ? Math.floor(firstStartSecs) : 0
  const firstHitHref = `${baseHref}?t=${firstSafeStart}`
  // Point to the exact moment when there is a single match; open the episode when multiple moments are listed below.
  const headerHref = group.hits.length === 1 ? firstHitHref : baseHref

  const explicitThumb = group.thumbnail?.trim() || null
  const coverSrc = isVideo
    ? explicitThumb ||
      (group.source_type === 'yt' ? getThumbnailUrl('yt', group.source_id, null) : null)
    : explicitThumb

  return (
    <article
      className={cn(
        'rounded-2xl border border-border/80 bg-card p-4 transition-colors sm:p-5',
        className,
      )}
    >
      <div className="flex items-start gap-3 sm:gap-4">
        <div
          className={cn(
            'shrink-0 overflow-hidden border border-border/70 bg-muted',
            isVideo ? 'aspect-video w-16 rounded-md sm:w-20' : 'size-11 rounded-lg sm:size-12',
          )}
        >
          <Cover src={coverSrc} seed={group.source_id} className="size-full object-cover" />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span
              className={cn(
                'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-semibold',
                meta.badgeClass,
                group.source_type === 'up' && 'text-emerald-800 dark:text-emerald-300',
              )}
            >
              {meta.label}
            </span>
            {languageLabel && languageLabel !== 'Unknown' ? <span>{languageLabel}</span> : null}
            {group.creator_name ? (
              <span title={group.creator_name} className="truncate font-medium text-foreground/80">
                {group.creator_name}
              </span>
            ) : null}
            {group.hits.length > 1 ? (
              <span className="ml-auto shrink-0 rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-secondary-foreground">
                {group.hits.length} moments
              </span>
            ) : null}
          </div>

          <h3 className="line-clamp-2 font-serif text-base font-semibold leading-snug tracking-[-0.01em] text-foreground sm:text-lg">
            <Link
              href={headerHref}
              className="transition-colors hover:text-primary focus-visible:outline-none focus-visible:underline"
            >
              {group.title || 'Untitled episode'}
            </Link>
          </h3>
        </div>
      </div>

      <div className="mt-3 space-y-1.5 border-l-2 border-border/80 pl-3.5 sm:ml-6 sm:pl-4">
        {group.hits.map((hit, idx) => {
          const startSecs = parseTimeToSeconds(hit.start)
          const safeStart = startSecs !== null ? Math.floor(startSecs) : 0
          const time = startSecs !== null ? formatSeconds(startSecs) : '00:00'
          const hitHref = `${baseHref}?t=${safeStart}`
          const matchPct =
            typeof hit.similarity === 'number' &&
            Number.isFinite(hit.similarity) &&
            hit.similarity > 0
              ? Math.min(100, Math.round(hit.similarity * 100))
              : null

          return (
            <Link
              key={`${safeStart}-${idx}`}
              href={hitHref}
              className="group/hit flex items-start gap-2.5 rounded-xl px-2.5 py-2 transition-colors hover:bg-accent/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-3"
            >
              <span className="shrink-0 rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-primary transition-colors group-hover/hit:bg-primary group-hover/hit:text-primary-foreground">
                [{time}]
              </span>
              {hit.text ? (
                <blockquote className="min-w-0 flex-1 text-sm leading-relaxed text-foreground/90">
                  &ldquo;{highlightExcerpt(hit.text, query)}&rdquo;
                </blockquote>
              ) : (
                <span className="min-w-0 flex-1" />
              )}
              <span className="flex shrink-0 items-center gap-1 pt-0.5 text-xs text-muted-foreground">
                {matchPct !== null ? (
                  <span className="font-mono tabular-nums">{matchPct}%</span>
                ) : null}
                <ArrowUpRight
                  className="h-3.5 w-3.5 text-primary transition-transform group-hover/hit:-translate-y-0.5 group-hover/hit:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </Link>
          )
        })}
      </div>
    </article>
  )
}

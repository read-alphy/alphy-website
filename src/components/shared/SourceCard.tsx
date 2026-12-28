'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Headphones, Lock, Mic, Play, Radio, Tv, Upload, type LucideIcon } from 'lucide-react'

import { Cover } from '@/components/shared/Cover'
import { HighlightText } from '@/components/shared/HighlightText'
import { getLanguageName } from '@/lib/languages'
import { getSourceTypeMeta, getThumbnailUrl } from '@/lib/media-url'
import { cn } from '@/lib/utils'
import { type SourceShallow, type SourceStatus, type SourceType } from '@/types/api'

export interface SourceCardProps {
  source: SourceShallow
  highlightQuery?: string
}

const PLATFORM_ICONS: Record<SourceType, LucideIcon> = {
  yt: Play,
  ap: Headphones,
  sp: Radio,
  tw: Tv,
  x: Mic,
  up: Upload,
}

const STATUS_META: Record<Exclude<SourceStatus, 'ready'>, { label: string; className: string }> = {
  queued: {
    label: 'Queued',
    className:
      'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-300',
  },
  transcribing: {
    label: 'Transcribing',
    className:
      'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-300',
  },
  summarizing: {
    label: 'Summarizing',
    className:
      'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-300',
  },
  failed: {
    label: 'Failed',
    className:
      'border-red-500/30 bg-red-500/10 text-red-700 dark:border-red-400/30 dark:bg-red-400/15 dark:text-red-300',
  },
}

function getFirstTakeaway(source: SourceShallow): string | null {
  for (const item of source.summaries ?? []) {
    const first = item.key_takeaways?.find((p) => typeof p === 'string' && p.trim().length > 0)
    if (first) return first.trim()
  }
  return null
}

function isVideoSource(sourceType: SourceType): boolean {
  return sourceType === 'yt' || sourceType === 'tw' || sourceType === 'x'
}

export function SourceCard({ source, highlightQuery }: SourceCardProps) {
  const router = useRouter()
  const thumbnailUrl = getThumbnailUrl(source.source_type, source.source_id, source.thumbnail)
  const typeMeta = getSourceTypeMeta(source.source_type)
  const PlatformIcon = PLATFORM_ICONS[source.source_type]
  const title = source.title?.trim() || 'Untitled source'
  const durationMins =
    typeof source.source_mins === 'number' &&
    Number.isFinite(source.source_mins) &&
    source.source_mins > 0
      ? Math.max(1, Math.round(source.source_mins))
      : null
  const languageLabel = source.lang ? getLanguageName(source.lang) : null
  const firstTakeaway = getFirstTakeaway(source)
  const href = `/${encodeURIComponent(source.source_type)}/${encodeURIComponent(source.source_id)}`
  const isVideo = isVideoSource(source.source_type)
  const statusInfo =
    source.status && source.status !== 'ready' ? STATUS_META[source.status] : null
  const coverSrc = isVideo
    ? source.thumbnail || (source.source_type === 'yt' ? thumbnailUrl : null)
    : source.thumbnail || null

  return (
    <article
      onPointerEnter={() => router.prefetch(href)}
      className="group relative flex h-full flex-col justify-between gap-3 rounded-2xl border border-border/85 bg-card p-4 transition-all duration-150 focus-within:ring-2 focus-within:ring-ring hover:border-primary/45 hover:shadow-[0_10px_28px_-16px_rgba(34,30,74,0.28)] sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold',
            typeMeta.badgeClass,
            source.source_type === 'up' && 'text-emerald-800 dark:text-emerald-300',
          )}
        >
          <PlatformIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
          {typeMeta.label}
        </span>

        {languageLabel && languageLabel !== 'Unknown' && <span>{languageLabel}</span>}

        {source.is_public === false && (
          <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-muted/60 px-1.5 py-0.5 text-[11px] font-medium text-foreground">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Private
          </span>
        )}

        {statusInfo && (
          <span
            className={cn(
              'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium',
              statusInfo.className,
            )}
          >
            {statusInfo.label}
          </span>
        )}

        {durationMins !== null && (
          <span className="ml-auto shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
            {durationMins} min · {Math.max(1, Math.round(durationMins / 12))}m read
          </span>
        )}
      </div>

      <div className="flex flex-1 items-start justify-between gap-3 sm:gap-4">
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className="line-clamp-2 font-serif text-[1.08rem] font-semibold leading-[1.3] tracking-[-0.015em] text-foreground transition-colors group-hover:text-primary sm:text-[1.2rem]">
            <Link
              href={href}
              className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline"
            >
              <HighlightText text={title} query={highlightQuery} />
            </Link>
          </h3>

          {source.creator_name && (
            <p
              title={source.creator_name}
              className="truncate text-[13px] font-medium text-muted-foreground"
            >
              {source.creator_name}
            </p>
          )}

          {firstTakeaway && (
            <p className="line-clamp-2 border-l-2 border-primary/30 pl-2.5 text-xs leading-relaxed text-muted-foreground">
              {firstTakeaway}
            </p>
          )}
        </div>

        <div
          className={cn(
            'shrink-0 overflow-hidden border border-border/70 bg-muted',
            isVideo ? 'aspect-video w-20 rounded-lg sm:w-28' : 'size-14 rounded-xl sm:size-16',
          )}
        >
          <Cover
            src={coverSrc}
            seed={source.source_id}
            className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.035]"
          />
        </div>
      </div>
    </article>
  )
}

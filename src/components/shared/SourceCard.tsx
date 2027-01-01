import { ArrowUpRight } from 'lucide-react'

import { Cover } from '@/components/shared/Cover'
import { HighlightText } from '@/components/shared/HighlightText'
import { IntentLink } from '@/components/shared/IntentLink'
import { PlatformIcon } from '@/components/shared/PlatformIcon'
import { formatSeconds } from '@/lib/format-timestamp'
import { getLanguageName } from '@/lib/languages'
import { getSourceTypeMeta, getThumbnailUrl } from '@/lib/media-url'
import { getTopicLabel } from '@/lib/topics'
import { cn } from '@/lib/utils'
import { type SourceShallow, type SourceStatus } from '@/types/api'

const PASSAGE_MARK_CLASS =
  'rounded-sm bg-primary/15 px-0.5 text-foreground dark:bg-primary/25'

export interface SourceCardProps {
  source: SourceShallow
  highlightQuery?: string
  priority?: boolean
}

const STATUS_LABELS: Record<Exclude<SourceStatus, 'ready'>, string> = {
  queued: 'Queued',
  transcribing: 'Transcribing',
  summarizing: 'Summarizing',
  failed: 'Failed',
}

function getFirstTakeaway(source: SourceShallow): string | null {
  for (const item of source.summaries ?? []) {
    const first = item.key_takeaways?.find((p) => typeof p === 'string' && p.trim().length > 0)
    if (first) return first.trim()
  }
  return null
}

/** One recording as a row. Put rows inside an element with the `rows` class. */
export function SourceCard({ source, highlightQuery }: SourceCardProps) {
  const title = source.title?.trim() || 'Untitled source'
  const mins = source.source_mins && source.source_mins > 0 ? Math.max(1, Math.round(source.source_mins)) : null
  const language = source.lang ? getLanguageName(source.lang) : null
  const topicLabel = getTopicLabel(source.primary_topic)
  const details = [
    topicLabel,
    language !== 'Unknown' && language,
    mins && `${mins} min`,
  ]
    .filter(Boolean)
    .join(' · ')
  const takeaway = getFirstTakeaway(source)
  const passages = highlightQuery ? (source.matched_passages ?? []) : []
  const status = source.status && source.status !== 'ready' ? source.status : null
  const href = `/${encodeURIComponent(source.source_type)}/${encodeURIComponent(source.source_id)}`

  return (
    <article className="group relative flex flex-col gap-x-6 gap-y-1 py-[1.125rem] text-muted-foreground lg:grid lg:grid-cols-[8.5rem_minmax(0,1fr)_minmax(0,11rem)_9rem] lg:items-baseline">
      <span className="flex items-center gap-2 text-sm lg:text-base">
        <PlatformIcon type={source.source_type} />
        {getSourceTypeMeta(source.source_type).label}
      </span>
      <div className="min-w-0">
        <h3 className="line-clamp-2 text-lg leading-6 text-foreground transition-colors group-hover:text-primary lg:text-base">
          <IntentLink
            href={href}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-ring"
          >
            {highlightQuery ? <HighlightText text={title} query={highlightQuery} splitTerms /> : title}
          </IntentLink>
          {source.is_public === false && <span className="text-muted-foreground"> · Private</span>}
          {status && (
            <span className={cn(status === 'failed' ? 'text-destructive' : 'text-primary')}>
              {' '}
              · {STATUS_LABELS[status]}
            </span>
          )}
        </h3>
        {takeaway && !passages.length && <p className="mt-1 line-clamp-1 text-sm">{takeaway}</p>}
        {passages.length > 0 && (
          <div className="mt-2.5 space-y-1.5">
            {passages.map((passage, idx) => {
              const safeStart = Math.max(0, Math.floor(passage.start))
              const timeLabel = formatSeconds(safeStart)
              return (
                <IntentLink
                  key={`${safeStart}-${idx}`}
                  href={`${href}?t=${safeStart}`}
                  className="group/passage relative z-10 flex items-start gap-3 rounded-md py-1 text-sm text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="w-12 shrink-0 tabular-nums text-primary">{timeLabel}</span>
                  <blockquote
                    role="presentation"
                    className="min-w-0 flex-1 line-clamp-2 leading-[1.375rem]"
                  >
                    &ldquo;
                    <HighlightText
                      text={passage.text.trim()}
                      query={highlightQuery}
                      splitTerms
                      markClassName={PASSAGE_MARK_CLASS}
                    />
                    &rdquo;
                  </blockquote>
                  <span className="flex shrink-0 items-center pt-0.5 text-muted-foreground">
                    <ArrowUpRight
                      className="h-3.5 w-3.5 text-primary transition-transform group-hover/passage:-translate-y-0.5 group-hover/passage:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </IntentLink>
              )
            })}
          </div>
        )}
      </div>
      <p className="contents text-sm lg:text-base">
        <span title={source.creator_name ?? undefined} className="truncate text-sm lg:text-base">
          {source.creator_name}
        </span>
        <span className="hidden text-right tabular-nums lg:block">{details}</span>
      </p>
    </article>
  )
}

/** One recording with its picture. Use it for platforms that supply one. */
export function SourceTile({ source, highlightQuery, priority = false }: SourceCardProps) {
  const title = source.title?.trim() || 'Untitled source'
  const language = source.lang ? getLanguageName(source.lang) : null
  const topicLabel = getTopicLabel(source.primary_topic)
  const picture =
    source.source_type === 'yt'
      ? getThumbnailUrl('yt', source.source_id, null)
      : source.thumbnail?.trim() || null

  return (
    <article className="group relative">
      <Cover
        src={picture}
        seed={source.source_id}
        priority={priority}
        className="aspect-video w-full rounded-lg object-cover"
      />
      <h3 className="mt-3 line-clamp-2 leading-[1.375rem] transition-colors group-hover:text-primary">
        <IntentLink
          href={`/${encodeURIComponent(source.source_type)}/${encodeURIComponent(source.source_id)}`}
          className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-ring"
        >
          {highlightQuery ? <HighlightText text={title} query={highlightQuery} /> : title}
        </IntentLink>
      </h3>
      <p className="mt-1 truncate text-sm text-muted-foreground">
        {[source.creator_name, topicLabel, language !== 'Unknown' && language]
          .filter(Boolean)
          .join(' · ')}
      </p>
    </article>
  )
}

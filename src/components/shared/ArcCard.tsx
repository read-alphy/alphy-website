import { IntentLink } from '@/components/shared/IntentLink'
import { getArcThumbnail } from '@/lib/curated-arcs'
import { getTopicLabel } from '@/lib/topics'
import { type PlaylistShallow } from '@/types/api'

import { Cover } from './Cover'

export function ArcCard({ arc, priority = false }: { arc: PlaylistShallow; priority?: boolean }) {
  const title = arc.name?.trim() || arc.title?.trim() || 'Untitled Arc'
  const count = arc.tracks_count
  const topicLabel = getTopicLabel(arc.primary_topic)
  const countText = count
    ? `${count.toLocaleString('en-US')} ${count === 1 ? 'recording' : 'recordings'}`
    : null
  const detail = [topicLabel, countText].filter(Boolean).join(' · ') || arc.description?.trim()

  return (
    <IntentLink
      href={`/arc/${encodeURIComponent(arc.uid)}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-secondary"
    >
      <Cover
        src={getArcThumbnail(arc)}
        seed={arc.uid || title}
        priority={priority}
        className="aspect-video w-full object-cover"
      />
      <span className="block p-5">
        <h3 className="line-clamp-2 text-xl leading-[1.625rem] transition-colors group-hover:text-primary">
          {title}
        </h3>
        {(detail || arc.is_public === false) && (
          <p className="mt-1 line-clamp-2 leading-[1.375rem] text-muted-foreground">
            {arc.is_public === false && <span className="text-foreground">Private. </span>}
            {detail}
          </p>
        )}
      </span>
    </IntentLink>
  )
}

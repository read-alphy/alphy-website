import * as React from 'react'
import Link from 'next/link'
import { Layers, Lock, Plus } from 'lucide-react'

import { getArcThumbnail } from '@/lib/curated-arcs'
import { Cover } from './Cover'
import { type PlaylistShallow } from '@/types/api'

export interface ArcCardProps {
  arc: PlaylistShallow
  wide?: boolean
}

export function ArcCard({ arc, wide }: ArcCardProps) {
  const title = arc.name?.trim() || arc.title?.trim() || 'Untitled Arc'
  const thumbnail = getArcThumbnail(arc)
  const isPrivate = arc.is_public === false

  return (
    <Link
      href={`/arc/${encodeURIComponent(arc.uid)}`}
      className={`group flex h-full items-center gap-4 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${wide ? 'sm:gap-8' : 'sm:flex-col sm:items-start'}`}
    >
      <div
        className={`relative aspect-[16/8] w-full overflow-hidden rounded-xl bg-muted max-sm:aspect-square max-sm:w-20 max-sm:shrink-0 ${wide ? 'sm:w-[32%]' : ''}`}
      >
        <Cover
          src={thumbnail}
          seed={arc.uid || title}
          className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.035]"
        />
        <div className="absolute left-2.5 top-2.5 hidden sm:flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-md bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
            <Layers className="h-3 w-3" aria-hidden="true" />
            Arc
          </span>
          {isPrivate ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-black/55 px-1.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Private
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1.5">
        {isPrivate && (
          <span className="inline-flex items-center gap-1 text-xs sm:hidden">
            <Lock className="size-3" />
            Private
          </span>
        )}
        <h3 className="line-clamp-2 font-serif text-xl font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary">
          {title}
        </h3>
        {arc.description && arc.description.trim().length > 0 ? (
          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {arc.description.trim()}
          </p>
        ) : null}
      </div>
    </Link>
  )
}

export function CreateArcCard() {
  return (
    <Link
      href="/arc/createArc"
      className="group flex h-full min-h-[196px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-card/50 p-6 text-center transition-all hover:border-primary/50 hover:bg-accent/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-background text-foreground transition-colors group-hover:border-primary/40 group-hover:text-primary">
        <Plus className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <p className="font-serif text-xl font-semibold text-foreground">New Arc</p>
        <p className="max-w-[24ch] text-xs leading-relaxed text-muted-foreground">
          Group sources and ask questions across them.
        </p>
      </div>
    </Link>
  )
}

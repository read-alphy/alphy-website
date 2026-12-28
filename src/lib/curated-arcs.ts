import { type PlaylistShallow } from '@/types/api'

export interface CuratedArc {
  arc_id: string
  name: string
  thumbnail_url: string | null
}

export const CURATED_ARCS: readonly CuratedArc[] = [
  {
    arc_id: 'NrPHkVQ',
    name: 'All Things Web3',
    thumbnail_url: null,
  },
  {
    arc_id: '4qiAyhU',
    name: 'The Lunar Society by Dwarkesh Patel',
    thumbnail_url: null,
  },
  {
    arc_id: '4Z4y6Ok',
    name: 'Human Behavioral Biology by Robert Sapolsky',
    thumbnail_url: null,
  },
  {
    arc_id: 'LnDFrJg',
    name: 'Veritasium',
    thumbnail_url: null,
  },
] as const

export function getArcThumbnail(
  arc: Pick<PlaylistShallow, 'uid' | 'id' | 'thumbnail_url' | 'image_url'>,
): string | null {
  if (arc.thumbnail_url && arc.thumbnail_url.trim()) {
    return arc.thumbnail_url.trim()
  }
  if (arc.image_url && arc.image_url.trim()) {
    return arc.image_url.trim()
  }
  return null
}

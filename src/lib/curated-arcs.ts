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
  {
    arc_id: 'ldJs58A',
    name: 'Philosophize This!',
    thumbnail_url: null,
  },
  {
    arc_id: 'hC09xow',
    name: 'Death with Shelly Kegan - YaleCourses',
    thumbnail_url: null,
  },
  {
    arc_id: 'FD7A4t4',
    name: 'Justice with Michael Sandel - Harvard University',
    thumbnail_url: null,
  },
  {
    arc_id: 'OLi1-G4',
    name: 'The Knowledge Project',
    thumbnail_url: null,
  },
  {
    arc_id: 'm1LoTpY',
    name: 'Financial Markets (2011) by Professor Shiller - YaleCourses',
    thumbnail_url: null,
  },
  {
    arc_id: 'v6en5c0',
    name: 'Maps Of Meaning',
    thumbnail_url: null,
  },
  {
    arc_id: 'naN1BIo',
    name: 'Y Combinator Podcast',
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

const ARC_GRADIENTS: readonly string[] = [
  'from-indigo-600/85 via-violet-600/75 to-slate-900/90',
  'from-amber-600/80 via-orange-600/70 to-stone-900/90',
  'from-emerald-600/80 via-teal-700/75 to-slate-900/90',
  'from-sky-600/80 via-indigo-700/75 to-slate-900/90',
  'from-rose-600/80 via-amber-700/70 to-stone-900/90',
  'from-violet-600/80 via-fuchsia-700/70 to-zinc-900/90',
]

export function getArcGradient(seed: string): string {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return ARC_GRADIENTS[hash % ARC_GRADIENTS.length]
}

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

// The storage host of the original Arc covers no longer exists.
const RETIRED_COVER_HOST = 'alphy.blob.core.windows.net'

// One recording from each of those Arcs supplies the cover. `hqdefault` marks videos without a wide image.
const ARC_COVERS: Readonly<Record<string, string>> = {
  '-oeyumw': 'HSeoJ5ayG7Q/hqdefault',
  '4qiAyhU': 'i75KvXVrtLw/hq720',
  '4Z4y6Ok': 'BqP4_4kr7-0/hqdefault',
  '9bEsrAo': 'jm9AYZHtAhw/hq720',
  '9CGOzgo': 'SIif11QOsRI/hq720',
  CVsEm9s: 'iw97uvIge7c/hq720',
  diAzhas: 'bWaHNa89qME/hq720',
  dmIrDBM: '8SF_h3xF3cE/hq720',
  e2lP3A8: 'dNKQYjsxgPU/hq720',
  E7VQkNo: 'ZY1BFv8qEeM/hq720',
  eFvNDKc: 'OW59njIg6TQ/hq720',
  FD7A4t4: '0O2Rq4HJBxw/hq720',
  FwTm_us: 'zzn3xDiw1iE/hq720',
  hC09xow: 'M6_J79ZsXko/hqdefault',
  Ib6ccG0: '-f7NHzo0_uE/hq720',
  iJST5Qk: '0KWT9wIYoF8/hq720',
  ldJs58A: '_TCtqudAJ7o/hq720',
  LH86FBo: '0V3mHewh1JU/hq720',
  LnDFrJg: 'TIe2oerd25c/hq720',
  m1LoTpY: '2yycGEFCNYE/hq720',
  naN1BIo: 'muWW7QWUnGk/hq720',
  NrPHkVQ: 'TDUzEE_fo9k/hq720',
  'OLi1-G4': '-10cairWi10/hq720',
  ORGRIgg: '_ndAoizXy64/hq720',
  q9cQKAo: 'SchmVoc5NzY/hq720',
  QJ0SGSk: '_OkTw766oCs/hq720',
  RqEmRD8: 'ZPPAOakITeQ/hq720',
  RybZMzA: 'hIP_joTOyek/hq720',
  T3Txaz8: 'GLcFCs7_ZKA/hq720',
  v6en5c0: 'sJVtAIIHxu0/hqdefault',
}

export function getArcThumbnail(
  arc: Pick<PlaylistShallow, 'uid' | 'id' | 'thumbnail_url' | 'image_url'> & {
    tracks?: { source_type: string; source_id: string }[]
  },
): string | null {
  const own = [arc.thumbnail_url, arc.image_url]
    .map((url) => url?.trim())
    .find((url) => url && !url.includes(RETIRED_COVER_HOST))
  if (own) return own
  const cover = ARC_COVERS[arc.uid]
  if (cover) return `https://i.ytimg.com/vi/${cover}.jpg`
  const video = arc.tracks?.find((track) => track.source_type === 'yt')
  return video ? `https://i.ytimg.com/vi/${video.source_id}/hqdefault.jpg` : null
}

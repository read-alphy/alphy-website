import { SITE_URL } from '@/lib/config'
import { getArcThumbnail } from '@/lib/curated-arcs'
import { type PlaylistDetail } from '@/types/api'

export interface ArcJsonLdProps {
  arc: PlaylistDetail
}

export function ArcJsonLd({ arc }: ArcJsonLdProps) {
  const rawThumb = getArcThumbnail(arc)
  const image = rawThumb
    ? /^https?:\/\//.test(rawThumb)
      ? rawThumb
      : `${SITE_URL}${rawThumb.startsWith('/') ? rawThumb : `/${rawThumb}`}`
    : undefined

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: arc.name || arc.title || 'Alphy Arc',
    description:
      arc.description?.trim() ||
      `Curated collection of ${arc.tracks.length} transcribed episodes on Alphy.`,
    url: `${SITE_URL}/arc/${encodeURIComponent(arc.uid)}`,
    ...(image ? { image } : {}),
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: arc.tracks.length,
      itemListElement: arc.tracks.map((track, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: track.title || track.source?.title || 'Untitled episode',
        url: `${SITE_URL}/${encodeURIComponent(track.source_type)}/${encodeURIComponent(track.source_id)}`,
      })),
    },
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
    />
  )
}

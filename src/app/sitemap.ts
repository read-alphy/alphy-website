import type { MetadataRoute } from 'next'

import { getSitemapData } from '@/lib/api/endpoints'
import { SITE_URL } from '@/lib/config'
import { CURATED_ARCS } from '@/lib/curated-arcs'

export const revalidate = 3600

const STATIC_ROUTES: ReadonlyArray<{
  path: string
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency']
  priority: number
}> = [
  { path: '/', changeFrequency: 'daily', priority: 1.0 },
  { path: '/explore', changeFrequency: 'daily', priority: 0.9 },
  { path: '/plans', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/about', changeFrequency: 'monthly', priority: 0.5 },
  { path: '/privacypolicy', changeFrequency: 'yearly', priority: 0.3 },
]

function parseValidDate(raw?: string | null): Date | undefined {
  if (!raw) {
    return undefined
  }
  const parsed = new Date(raw)
  return Number.isNaN(parsed.getTime()) ? undefined : parsed
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${SITE_URL}${route.path}`,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }))

  const fallbackArcEntries: MetadataRoute.Sitemap = CURATED_ARCS.map((arc) => ({
    url: `${SITE_URL}/arc/${encodeURIComponent(arc.arc_id)}`,
    changeFrequency: 'weekly',
    priority: 0.7,
  }))

  try {
    const data = await getSitemapData(
      { limit: 5000, offset: 0 },
      { timeoutMs: 4000, next: { revalidate: 3600 } },
    )

    const seenUrls = new Set<string>(staticEntries.map((entry) => entry.url))
    const dynamicEntries: MetadataRoute.Sitemap = []

    const sources = Array.isArray(data?.sources) ? data.sources : []
    for (const source of sources) {
      if (!source || source.source_type === 'up' || !source.source_id) {
        continue
      }
      const url = `${SITE_URL}/${encodeURIComponent(source.source_type)}/${encodeURIComponent(source.source_id)}`
      if (seenUrls.has(url)) {
        continue
      }
      seenUrls.add(url)
      const lastModified = parseValidDate(source.updated_at)
      dynamicEntries.push({
        url,
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: 'weekly',
        priority: 0.8,
      })
    }

    const playlists = Array.isArray(data?.playlists) ? data.playlists : []
    for (const playlist of playlists) {
      if (!playlist?.uid) {
        continue
      }
      const url = `${SITE_URL}/arc/${encodeURIComponent(playlist.uid)}`
      if (seenUrls.has(url)) {
        continue
      }
      seenUrls.add(url)
      dynamicEntries.push({
        url,
        changeFrequency: 'weekly',
        priority: 0.7,
      })
    }

    // Ensure curated arcs are always present even if backend returns an empty playlist list
    for (const arcEntry of fallbackArcEntries) {
      if (!seenUrls.has(arcEntry.url)) {
        seenUrls.add(arcEntry.url)
        dynamicEntries.push(arcEntry)
      }
    }

    return [...staticEntries, ...dynamicEntries]
  } catch {
    return [...staticEntries, ...fallbackArcEntries]
  }
}

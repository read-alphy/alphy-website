import type { Metadata } from 'next'

import { EmbedArcClient, type EmbedPayload } from '@/components/embed/EmbedArcClient'
import { API_URL } from '@/lib/config'

export const metadata: Metadata = {
  title: 'Ask My Archive',
  robots: { index: false, follow: false },
}

async function fetchEmbed(arcId: string): Promise<EmbedPayload | null> {
  try {
    const res = await fetch(`${API_URL.replace(/\/$/, '')}/playlists/${encodeURIComponent(arcId)}/embed`, {
      cache: 'no-store',
    })
    if (!res.ok) return null
    return (await res.json()) as EmbedPayload
  } catch {
    return null
  }
}

export default async function EmbedArcPage({
  params,
  searchParams,
}: {
  params: Promise<{ arc_id: string }>
  searchParams: Promise<{ mode?: string }>
}) {
  const { arc_id } = await params
  const { mode } = await searchParams
  const initialData = await fetchEmbed(arc_id)
  return (
    <EmbedArcClient
      arcId={arc_id}
      mode={mode === 'brief' ? 'brief' : 'widget'}
      initialData={initialData}
    />
  )
}

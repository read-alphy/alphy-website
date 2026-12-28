import type { Metadata } from 'next'

import { ArcEditorClient } from '@/components/arcs/ArcEditorClient'

export const metadata: Metadata = {
  title: 'Edit Arc',
  description: 'Update Arc details, episode order, and visibility.',
  robots: { index: false, follow: false },
}

export interface EditArcPageProps {
  params: Promise<{ arc_id: string }>
}

export default async function EditArcPage({ params }: EditArcPageProps) {
  const { arc_id } = await params
  return <ArcEditorClient mode="edit" arcId={arc_id} />
}

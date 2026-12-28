import type { Metadata } from 'next'

import { ArcEditorClient } from '@/components/arcs/ArcEditorClient'

export const metadata: Metadata = {
  title: 'Create Arc',
  description: 'Assemble episodes into a multi-source Arc for cross-episode Q&A.',
  robots: { index: false, follow: false },
}

export default function CreateArcPage() {
  return <ArcEditorClient mode="create" />
}

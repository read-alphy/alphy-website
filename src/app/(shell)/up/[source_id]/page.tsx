import * as React from 'react'
import { type Metadata } from 'next'
import { notFound } from 'next/navigation'

import { SourceSkeleton } from '@/components/source/SourceSkeleton'
import { SourceWorkspace } from '@/components/source/SourceWorkspace'

export const metadata: Metadata = {
  title: 'Private Upload',
  robots: { index: false, follow: false },
}

interface UploadSourcePageProps {
  params: Promise<{
    source_id: string
  }>
}

export default async function UploadSourcePage({ params }: UploadSourcePageProps) {
  const { source_id } = await params

  if (!source_id || source_id === '[object Object]') {
    notFound()
  }

  return (
    <React.Suspense fallback={<SourceSkeleton />}>
      <SourceWorkspace
        key={`up:${source_id}`}
        sourceType="up"
        sourceId={source_id}
        initialSource={null}
      />
    </React.Suspense>
  )
}

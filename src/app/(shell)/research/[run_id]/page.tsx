import type { Metadata } from 'next'

import { ResearchWorkspace } from '@/components/research/ResearchWorkspace'
import { API_URL } from '@/lib/config'
import type { ResearchRunDetail } from '@/types/api'

export const metadata: Metadata = {
  title: 'Spoken Research Dossier',
  description:
    'Citation-verified spoken deep research brief with exact timestamps, ±60s raw transcript windows, and expert contradictions.',
}

async function fetchInitialRun(runId: string): Promise<ResearchRunDetail | null> {
  try {
    const res = await fetch(`${API_URL.replace(/\/$/, '')}/research/${encodeURIComponent(runId)}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return null
    return (await res.json()) as ResearchRunDetail
  } catch {
    return null
  }
}

export default async function ResearchRunPage({
  params,
}: {
  params: Promise<{ run_id: string }>
}) {
  const { run_id } = await params
  const initialRun = await fetchInitialRun(run_id)
  return <ResearchWorkspace runId={run_id} initialRun={initialRun} />
}

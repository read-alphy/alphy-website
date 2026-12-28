'use client'

import * as React from 'react'
import { MessageSquare } from 'lucide-react'

import { StreamingChatPanel } from '@/components/shared/StreamingChatPanel'
import { askSourceQuestion } from '@/lib/api/endpoints'
import { type SourceType, type SummaryItem } from '@/types/api'

export interface QAViewProps {
  sourceType: SourceType
  sourceId: string
  summary: SummaryItem | null
  prefillRequest?: { text: string; nonce: number } | null
  onCitationClick: (seconds: number | null) => void
}

export function QAView({
  sourceType,
  sourceId,
  summary,
  prefillRequest,
  onCitationClick,
}: QAViewProps) {
  const payloadExtra = React.useMemo(
    () => ({ source: { source_type: sourceType, source_id: sourceId } }),
    [sourceType, sourceId],
  )

  const restFallback = React.useCallback(
    (question: string, signal?: AbortSignal) =>
      askSourceQuestion(sourceType, sourceId, question, signal),
    [sourceType, sourceId],
  )

  const starters = React.useMemo(
    () =>
      summary?.key_qa
        ? Object.keys(summary.key_qa)
            .map((q) => q.trim())
            .filter(Boolean)
            .slice(0, 6)
        : [],
    [summary?.key_qa],
  )

  const loginHref = `/u/login?next=${encodeURIComponent(`/${sourceType}/${sourceId}?tab=qa`)}`

  return (
    <StreamingChatPanel
      variant="embedded"
      title={
        <>
          <MessageSquare className="h-5 w-5 text-primary" aria-hidden="true" />
          <span>Ask this source</span>
        </>
      }
      placeholder="Ask a question…"
      inputAriaLabel="Ask a question about this source"
      payloadExtra={payloadExtra}
      restFallback={restFallback}
      suggestedQuestions={starters}
      prefillRequest={prefillRequest}
      loginHref={loginHref}
      onCitationClick={onCitationClick}
    />
  )
}

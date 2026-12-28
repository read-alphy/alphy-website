'use client'

import { useCallback, useMemo, useState } from 'react'
import { MessageSquareText } from 'lucide-react'

import { StreamingChatPanel } from '@/components/shared/StreamingChatPanel'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { askMyLibraryQuestion } from '@/lib/api/endpoints'

export function AskLibraryPanel() {
  const [includeBookmarks, setIncludeBookmarks] = useState(true)

  const payloadExtra = useMemo(
    () => ({ my_works: { include_bookmarks: includeBookmarks } }),
    [includeBookmarks],
  )

  const restFallback = useCallback(
    (question: string) => askMyLibraryQuestion(question, { include_bookmarks: includeBookmarks }),
    [includeBookmarks],
  )

  return (
    <StreamingChatPanel
      title={
        <>
          <MessageSquareText className="h-5 w-5 text-primary" aria-hidden="true" />
          Ask Your Library
        </>
      }
      placeholder="Ask about your recordings…"
      emptyState={
        includeBookmarks
          ? 'Search your submissions, uploads, and bookmarks.'
          : 'Search your submissions and uploads.'
      }
      requireAuth
      payloadExtra={payloadExtra}
      restFallback={restFallback}
      headerExtra={
        <div className="flex items-center gap-2">
          <Switch
            id="ask-include-bookmarks"
            checked={includeBookmarks}
            onCheckedChange={setIncludeBookmarks}
          />
          <Label
            htmlFor="ask-include-bookmarks"
            className="cursor-pointer text-xs font-medium text-muted-foreground"
          >
            Include bookmarks
          </Label>
        </div>
      }
    />
  )
}

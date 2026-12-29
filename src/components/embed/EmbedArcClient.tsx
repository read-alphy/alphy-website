'use client'

import Link from 'next/link'
import * as React from 'react'
import { Loader2, Search, Send } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { API_URL } from '@/lib/config'

export interface EmbedEpisode {
  source_type: string
  source_id: string
  title: string
  creator_name: string
  url: string
}

export interface EmbedPayload {
  uid: string
  name: string
  description: string
  white_label: boolean
  workspace_folder?: string | null
  episode_count: number
  episodes: EmbedEpisode[]
  latest_radar?: {
    headline: string
    markdown_digest: string
    narrative_shifts: Array<{ theme: string; alert: string; episode_count: number }>
  } | null
}

interface Citation {
  source_type: string
  source_id: string
  title: string
  timestamp: string
  start_sec: number
  text: string
  url: string
}

export function EmbedArcClient({
  arcId,
  mode,
  initialData,
}: {
  arcId: string
  mode: 'widget' | 'brief'
  initialData: EmbedPayload | null
}) {
  const [question, setQuestion] = React.useState('')
  const [asking, setAsking] = React.useState(false)
  const [answer, setAnswer] = React.useState<string | null>(null)
  const [citations, setCitations] = React.useState<Citation[]>([])
  const [error, setError] = React.useState<string | null>(null)

  if (!initialData) {
    return (
      <div className="mx-auto max-w-2xl p-6 text-sm text-muted-foreground">
        This public collection brief is unavailable or set to private.
      </div>
    )
  }

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = question.trim()
    if (trimmed.length < 2 || asking) return
    setAsking(true)
    setError(null)
    try {
      const res = await fetch(
        `${API_URL.replace(/\/$/, '')}/playlists/${encodeURIComponent(arcId)}/embed/ask`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: trimmed }),
        },
      )
      if (!res.ok) throw new Error('Could not query this public collection.')
      const body = (await res.json()) as { answer: string; citations: Citation[] }
      setAnswer(body.answer)
      setCitations(body.citations || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.')
    } finally {
      setAsking(false)
    }
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl space-y-6 bg-background px-5 py-6 text-foreground">
      <header className="space-y-1.5 border-b pb-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {mode === 'brief'
            ? 'Client Weekly Radar Brief'
            : 'Ask My Archive'}
          {initialData.workspace_folder ? ` · ${initialData.workspace_folder}` : ''}
        </p>
        <h1 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
          {initialData.name}
        </h1>
        {initialData.description ? (
          <p className="text-xs leading-relaxed text-muted-foreground">{initialData.description}</p>
        ) : null}
      </header>

      {mode === 'brief' && initialData.latest_radar ? (
        <section className="space-y-3 rounded-xl border bg-card p-4">
          <h2 className="text-sm font-semibold">{initialData.latest_radar.headline}</h2>
          {initialData.latest_radar.narrative_shifts.length > 0 ? (
            <ul className="list-disc space-y-1 pl-5 text-xs text-foreground/90">
              {initialData.latest_radar.narrative_shifts.map((ns) => (
                <li key={ns.theme}>
                  <strong>{ns.theme}:</strong> {ns.alert}
                </li>
              ))}
            </ul>
          ) : (
            <p className="whitespace-pre-line text-xs text-muted-foreground">
              {initialData.latest_radar.markdown_digest}
            </p>
          )}
        </section>
      ) : null}

      <section aria-label="Ask this public archive" className="space-y-3">
        <form onSubmit={(e) => void handleAsk(e)} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question across these public recordings…"
              aria-label="Ask this archive"
              className="h-10 pl-9 text-sm"
            />
          </div>
          <Button type="submit" disabled={asking || question.trim().length < 2} className="h-10 gap-1.5">
            {asking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Ask
          </Button>
        </form>

        {error ? (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        ) : null}

        {answer ? (
          <div className="space-y-3 rounded-xl border bg-card p-4 text-xs">
            <p className="whitespace-pre-line leading-relaxed text-foreground/90">{answer}</p>
            {citations.length > 0 ? (
              <div className="flex flex-wrap gap-2 border-t pt-3">
                {citations.map((c, idx) => (
                  <Link
                    key={`${c.source_type}-${c.source_id}-${c.start_sec}-${idx}`}
                    href={c.url}
                    target="_blank"
                    className="rounded-md border border-primary/25 bg-primary/[0.06] px-2 py-1 font-medium text-primary hover:underline"
                  >
                    {c.title} · {c.timestamp}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <section aria-label="Included episodes" className="space-y-2 border-t pt-4">
        <p className="text-xs font-medium text-muted-foreground">
          {initialData.episode_count} public {initialData.episode_count === 1 ? 'recording' : 'recordings'}
        </p>
        <ul className="space-y-1.5 text-xs">
          {initialData.episodes.map((ep) => (
            <li key={`${ep.source_type}-${ep.source_id}`}>
              <Link href={ep.url} target="_blank" className="font-medium text-foreground hover:text-primary hover:underline">
                {ep.title}
              </Link>
              {ep.creator_name ? <span className="text-muted-foreground"> · {ep.creator_name}</span> : null}
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}

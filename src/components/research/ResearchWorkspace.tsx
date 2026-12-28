'use client'

import Link from 'next/link'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Layers,
  Loader2,
  Play,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ServiceUnavailableState } from '@/components/shared/ServiceUnavailableState'
import { Skeleton } from '@/components/ui/skeleton'
import { getResearchExportUrl, getResearchRun } from '@/lib/api/endpoints'
import { API_URL } from '@/lib/config'
import { formatSeconds } from '@/lib/format-timestamp'
import { cn } from '@/lib/utils'
import { useToast } from '@/providers/toast-provider'
import {
  type ConflictFlag,
  type HighlightClip,
  type ResearchRunDetail,
  type VerifiedCitation,
} from '@/types/api'

const CONFLICT_LABELS: Record<ConflictFlag, { label: string; className: string }> = {
  operator: {
    label: 'Operator',
    className:
      'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  },
  vc_investor: {
    label: 'Investor (check bias)',
    className: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  },
  vendor: {
    label: 'Vendor (check bias)',
    className: 'border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-300',
  },
  analyst: {
    label: 'Analyst / Researcher',
    className: 'border-sky-500/30 bg-sky-500/10 text-sky-800 dark:text-sky-300',
  },
  unknown: {
    label: 'Unverified role',
    className: 'border-border bg-muted text-muted-foreground',
  },
}

const RECENCY_OPTIONS = [
  { id: 'all', label: 'All dates', days: null },
  { id: '30d', label: 'Last 30d', days: 30 },
  { id: '90d', label: 'Last 90d', days: 90 },
  { id: '180d', label: 'Last 6m', days: 180 },
] as const

const DROP_REASON_LABELS: Record<string, string> = {
  sponsor_fluff: 'Sponsor read / ad break',
  off_topic: 'Off-topic or low practitioner signal',
  out_of_date_range: 'Outside requested date window',
  no_transcript: 'No transcript available',
  duplicate: 'Duplicate recording',
  unverified_quote: 'Quote failed SRT verification',
}

function resolveMediaUrl(raw?: string | null): string | null {
  if (!raw) return null
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw
  return `${API_URL.replace(/\/$/, '')}${raw.startsWith('/') ? raw : `/${raw}`}`
}

function isWithinDays(dateStr: string, days: number | null): boolean {
  if (!days) return true
  const parsed = Date.parse(`${dateStr}T00:00:00Z`)
  if (!Number.isFinite(parsed)) return true
  return Date.now() - parsed <= days * 86_400_000
}

function CitationBadge({ citation }: { citation: VerifiedCitation }) {
  const conflict = CONFLICT_LABELS[citation.conflict_flag] ?? CONFLICT_LABELS.unknown
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-primary/25 bg-primary/[0.06] px-2 py-1 text-left font-medium text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Play className="h-3 w-3 shrink-0" />
            <span className="truncate max-w-[260px]">
              {citation.speaker_full_name} · {citation.role_and_org} · {citation.published_date} ·{' '}
              <span className="font-mono">{citation.timestamp_label}</span>
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(92vw,420px)] space-y-3 p-4 text-xs" align="start">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-foreground">{citation.speaker_full_name}</span>
              <span className={cn('rounded border px-1.5 py-0.5 text-[10px] font-medium', conflict.className)}>
                {conflict.label}
              </span>
            </div>
            <p className="text-muted-foreground">
              {citation.role_and_org} · <em>{citation.show_title}</em> ({citation.published_date})
            </p>
          </div>
          <blockquote className="rounded-md border-l-2 border-primary/60 bg-muted/40 p-2.5 text-foreground/95">
            “{citation.quote}”
          </blockquote>
          {citation.math_verification_note ? (
            <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-amber-900 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{citation.math_verification_note}</span>
            </div>
          ) : null}
          <div className="space-y-1">
            <p className="font-semibold uppercase tracking-wider text-[10px] text-muted-foreground">
              Raw ±60s transcript window
            </p>
            <pre className="max-h-44 overflow-y-auto whitespace-pre-wrap rounded-md border bg-muted/30 p-2 font-mono text-[11px] leading-relaxed text-foreground/90">
              {citation.raw_context_window}
            </pre>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href={citation.alphy_url}
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
            >
              Jump to {citation.timestamp_label}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            {citation.source_url.startsWith('http') ? (
              <a
                href={citation.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline"
              >
                Original source
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null}
          </div>
        </PopoverContent>
      </Popover>

      <span className={cn('rounded border px-1.5 py-0.5 text-[10px] font-medium', conflict.className)}>
        {conflict.label}
      </span>

      {citation.math_verification_note ? (
        <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-900 dark:text-amber-200">
          <AlertTriangle className="h-3 w-3 shrink-0" />
          Math check flagged
        </span>
      ) : null}
    </div>
  )
}

function ClipPlayerCard({ clip, primary = false }: { clip: HighlightClip; primary?: boolean }) {
  const audioRef = React.useRef<HTMLAudioElement | null>(null)
  const resolvedMedia = resolveMediaUrl(clip.media_url)

  const handlePlaySegment = () => {
    const el = audioRef.current
    if (!el) return
    el.currentTime = Math.max(0, clip.start_sec)
    void el.play().catch(() => undefined)
  }

  return (
    <div
      className={cn(
        'rounded-xl border p-4',
        primary ? 'border-primary/35 bg-primary/[0.04]' : 'border-border bg-card',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-muted-foreground">
            {primary ? (
              <Badge className="text-[10px]">Primary Clip · {Math.round(clip.duration_sec)}s</Badge>
            ) : (
              <Badge variant="outline" className="text-[10px]">
                Backup Clip · {Math.round(clip.duration_sec)}s
              </Badge>
            )}
            <span className="font-mono">
              {formatSeconds(clip.start_sec)}–{formatSeconds(clip.end_sec)}
            </span>
          </div>
          <h3 className="text-sm font-semibold text-foreground">{clip.title}</h3>
          <p className="text-xs text-muted-foreground">
            {clip.speaker_full_name} · <em>{clip.show_title}</em> ({clip.published_date})
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="min-h-9 shrink-0 gap-1.5 text-xs">
          <Link href={clip.alphy_url}>
            <Play className="h-3.5 w-3.5" />
            Open at {formatSeconds(clip.start_sec)}
          </Link>
        </Button>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-foreground/85">{clip.why_it_matters}</p>
      {resolvedMedia ? (
        <div className="mt-3 space-y-2">
          <audio ref={audioRef} controls preload="none" src={resolvedMedia} className="h-9 w-full" />
          <button
            type="button"
            onClick={handlePlaySegment}
            className="text-[11px] font-medium text-primary hover:underline"
          >
            Jump audio to {formatSeconds(clip.start_sec)}
          </button>
        </div>
      ) : (
        <p className="mt-2 text-[11px] text-muted-foreground">
          Direct inline audio seek unavailable for this source — use “Open at{' '}
          {formatSeconds(clip.start_sec)}” to read the verified transcript window.
        </p>
      )}
    </div>
  )
}

export interface ResearchWorkspaceProps {
  runId: string
  initialRun: ResearchRunDetail | null
}

export function ResearchWorkspace({ runId, initialRun }: ResearchWorkspaceProps) {
  const { toast } = useToast()
  const [recencyDays, setRecencyDays] = React.useState<number | null>(null)
  const [auditOpen, setAuditOpen] = React.useState(false)
  const [backupsOpen, setBackupsOpen] = React.useState(false)

  const query = useQuery<ResearchRunDetail, Error>({
    queryKey: ['research-run', runId],
    queryFn: ({ signal }) => getResearchRun(runId, { signal }),
    initialData: initialRun ?? undefined,
    refetchInterval: (q) => {
      const st = q.state.data?.status
      return st && st !== 'ready' && st !== 'failed' ? 1500 : false
    },
    retry: false,
  })

  const run = query.data ?? initialRun

  if (!run) {
    if (query.isLoading) {
      return (
        <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-8 sm:px-8">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      )
    }
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-8">
        <ServiceUnavailableState
          title="Could not load this research dossier"
          detail={query.error?.message}
          onRetry={() => void query.refetch()}
          isRetrying={query.isFetching}
        />
      </div>
    )
  }

  const dossier = run.dossier
  const isProcessing = run.status !== 'ready' && run.status !== 'failed'

  const handleCopyMarkdown = async () => {
    if (!run.dossier_markdown) return
    try {
      await navigator.clipboard.writeText(run.dossier_markdown)
      toast({ title: 'Markdown dossier copied', variant: 'success' })
    } catch {
      toast({ title: 'Could not copy dossier', variant: 'destructive' })
    }
  }

  const visibleCitations = dossier
    ? Object.values(dossier.citations).filter((c) => isWithinDays(c.published_date, recencyDays))
    : []
  const visibleCitationIds = new Set(visibleCitations.map((c) => c.claim_id))

  return (
    <div className="mx-auto w-full max-w-5xl space-y-7 px-4 py-6 sm:px-8 sm:py-10">
      {/* Header & Sources Checked Funnel */}
      <header className="space-y-4 border-b pb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              Spoken Research Dossier
            </span>
            <Badge variant="outline" className="uppercase text-[10px]">
              {run.mode}
            </Badge>
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              SRT quote-verified
            </span>
          </div>
          {run.playlist_uid ? (
            <Button asChild variant="outline" size="sm" className="min-h-9 gap-1.5 text-xs">
              <Link href={`/arc/${encodeURIComponent(run.playlist_uid)}`}>
                <Layers className="h-3.5 w-3.5" />
                Ask follow-up in Collection
              </Link>
            </Button>
          ) : null}
        </div>

        <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          {dossier?.headline || run.goal_prompt}
        </h1>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-muted-foreground">
          <span>
            <strong className="text-foreground">{run.candidates_found}</strong> recordings found
          </span>
          <span aria-hidden="true">→</span>
          <span>
            <strong className="text-foreground">{run.transcripts_scanned}</strong> transcripts scanned
          </span>
          <span aria-hidden="true">→</span>
          <span>
            <strong className="text-foreground">{run.sources_selected}</strong> sources selected
          </span>
          {dossier ? (
            <>
              <span aria-hidden="true">→</span>
              <span>
                <strong className="text-foreground">{Object.keys(dossier.citations).length}</strong>{' '}
                verified claims
              </span>
            </>
          ) : null}
        </div>

        {/* Exports (CF-008) */}
        {dossier ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-9 gap-1.5 text-xs"
              onClick={() => void handleCopyMarkdown()}
            >
              <Copy className="h-3.5 w-3.5" />
              Copy Brief
            </Button>
            {(
              [
                { fmt: 'markdown', label: 'Markdown', icon: FileText },
                { fmt: 'notion', label: 'Notion Blocks', icon: Download },
                { fmt: 'readwise', label: 'Readwise', icon: Download },
                { fmt: 'csv', label: 'Candid Numbers CSV', icon: FileSpreadsheet },
              ] as const
            ).map(({ fmt, label, icon: Icon }) => (
              <Button key={fmt} asChild variant="outline" size="sm" className="min-h-9 gap-1.5 text-xs">
                <a href={getResearchExportUrl(run.id, fmt)} download>
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </a>
              </Button>
            ))}
          </div>
        ) : null}
      </header>

      {isProcessing ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-primary/25 bg-primary/[0.04] p-5 text-sm"
        >
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          <div>
            <p className="font-semibold text-foreground capitalize">Stage: {run.status}…</p>
            <p className="text-xs text-muted-foreground">
              Checking transcripts, filtering sponsor reads, and verifying exact SRT timestamps.
            </p>
          </div>
        </div>
      ) : null}

      {run.status === 'failed' ? (
        <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive">
          Research run failed: {run.error_message || 'Unexpected error.'} Any reserved credits are
          automatically refunded.
        </div>
      ) : null}

      {dossier ? (
        <>
          {/* Recency Filter (CF-004: 30d / 90d / 6m) */}
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Recency filter">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              Recency:
            </span>
            {RECENCY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={recencyDays === opt.days}
                onClick={() => setRecencyDays(opt.days)}
                className={cn(
                  'min-h-8 rounded-full border px-3 text-xs font-medium transition-colors',
                  recencyDays === opt.days
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* CF-006: 60-Second Mobile-First TL;DR above fold */}
          <section aria-label="60-second action brief" className="space-y-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              <h2 className="font-serif text-2xl font-semibold tracking-tight">
                Do This Tomorrow (60-Second Brief)
              </h2>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {dossier.do_this_tomorrow.map((bullet, idx) => {
                const cites = bullet.citation_ids
                  .filter((id) => visibleCitationIds.has(id))
                  .map((id) => dossier.citations[id])
                  .filter(Boolean)
                return (
                  <div key={`${bullet.headline}-${idx}`} className="rounded-xl border bg-card p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                      Action {idx + 1}
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-foreground">{bullet.headline}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-foreground/85">
                      {bullet.action}
                    </p>
                    {cites.map((c) => (
                      <CitationBadge key={c.claim_id} citation={c} />
                    ))}
                  </div>
                )
              })}
            </div>

            {/* ONE 30-60s Killer Clip (CF-006) */}
            {dossier.killer_clip ? <ClipPlayerCard clip={dossier.killer_clip} primary /> : null}
          </section>

          {/* CF-005 Arithmetic & Statistical Sanity Alerts */}
          {dossier.math_warnings.length > 0 ? (
            <section
              aria-label="Spoken math and statistical checks"
              className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs"
            >
              <div className="mb-2 flex items-center gap-2 font-semibold text-amber-950 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Spoken Math & Statistical Sanity Checks</span>
              </div>
              <ul className="list-disc space-y-1 pl-5 text-amber-900 dark:text-amber-200/90">
                {dossier.math_warnings.map((warn, i) => (
                  <li key={i}>{warn}</li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Where Experts Disagree (Stacked mobile cards / desktop grid) */}
          {dossier.expert_contradictions.length > 0 ? (
            <section aria-label="Where experts disagree" className="space-y-4">
              <div className="flex items-center gap-2">
                <Scale className="h-5 w-5 text-primary" />
                <h2 className="font-serif text-2xl font-semibold tracking-tight">
                  Where Experts Disagree
                </h2>
              </div>
              <div className="space-y-3">
                {dossier.expert_contradictions.map((pair, idx) => {
                  const citeA = dossier.citations[pair.citation_a_id]
                  const citeB = dossier.citations[pair.citation_b_id]
                  return (
                    <div key={`${pair.topic}-${idx}`} className="rounded-xl border bg-card p-4 sm:p-5">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-base font-semibold text-foreground">{pair.topic}</h3>
                        <Badge variant="secondary" className="text-[11px]">
                          Operating variable: {pair.operating_variable}
                        </Badge>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Position A
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-foreground/90">
                            {pair.position_a}
                          </p>
                          {citeA ? <CitationBadge citation={citeA} /> : null}
                        </div>
                        <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Position B
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-foreground/90">
                            {pair.position_b}
                          </p>
                          {citeB ? <CitationBadge citation={citeB} /> : null}
                        </div>
                      </div>
                      <p className="mt-3 text-xs font-medium text-foreground/80">
                        Takeaway: {pair.takeaway}
                      </p>
                    </div>
                  )
                })}
              </div>
            </section>
          ) : null}

          {/* Full Playbook Sections (Stacked cards) */}
          {dossier.playbook_sections.map((section) => (
            <section key={section.heading} className="space-y-3">
              <div>
                <h2 className="font-serif text-2xl font-semibold tracking-tight">
                  {section.heading}
                </h2>
                <p className="text-xs text-muted-foreground">{section.summary}</p>
              </div>
              <div className="space-y-3">
                {section.bullets.map((b, i) => {
                  const cites = b.citation_ids
                    .filter((id) => visibleCitationIds.has(id))
                    .map((id) => dossier.citations[id])
                    .filter(Boolean)
                  if (recencyDays !== null && cites.length === 0) return null
                  return (
                    <div key={`${b.headline}-${i}`} className="rounded-xl border bg-card p-4">
                      <h3 className="text-sm font-semibold text-foreground">{b.headline}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-foreground/90">{b.action}</p>
                      {cites.map((c) => (
                        <CitationBadge key={c.claim_id} citation={c} />
                      ))}
                    </div>
                  )
                })}
              </div>
            </section>
          ))}

          {/* Expandable Backup Clips */}
          {dossier.backup_clips.length > 0 ? (
            <Collapsible open={backupsOpen} onOpenChange={setBackupsOpen}>
              <CollapsibleTrigger asChild>
                <Button variant="outline" className="w-full justify-between">
                  <span>
                    Backup verified clips ({dossier.backup_clips.length})
                  </span>
                  <ChevronDown
                    className={cn('h-4 w-4 transition-transform', backupsOpen && 'rotate-180')}
                  />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-3 space-y-3">
                {dossier.backup_clips.map((clip) => (
                  <ClipPlayerCard key={clip.clip_id} clip={clip} />
                ))}
              </CollapsibleContent>
            </Collapsible>
          ) : null}

          {/* Expandable Sources Checked Audit Log (CF-004 / CF-007) */}
          <Collapsible open={auditOpen} onOpenChange={setAuditOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="outline" className="w-full justify-between">
                <span>
                  Sources checked & drop reasons ({dossier.sources_checked_log.length})
                </span>
                <ChevronDown
                  className={cn('h-4 w-4 transition-transform', auditOpen && 'rotate-180')}
                />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-3 space-y-2">
              {dossier.sources_checked_log.map((entry) => (
                <div
                  key={`${entry.source_type}-${entry.source_id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{entry.title}</p>
                    <p className="text-muted-foreground">
                      {entry.creator_name} · {entry.published_date}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={entry.selection_status === 'selected' ? 'default' : 'outline'}
                      className="text-[10px] capitalize"
                    >
                      {entry.selection_status}
                    </Badge>
                    {entry.drop_reason ? (
                      <span className="text-[11px] text-muted-foreground">
                        {DROP_REASON_LABELS[entry.drop_reason] ?? entry.drop_reason}
                      </span>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">
                        {entry.claims_extracted} claims
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </CollapsibleContent>
          </Collapsible>

          <footer className="border-t pt-4 text-xs text-muted-foreground">
            {dossier.methodology_note}
          </footer>
        </>
      ) : null}
    </div>
  )
}

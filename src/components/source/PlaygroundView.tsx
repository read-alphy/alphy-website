'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlignLeft,
  AudioLines,
  Briefcase,
  Check,
  CheckSquare,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Film,
  HelpCircle,
  Highlighter,
  History,
  Lightbulb,
  LineChart,
  Loader2,
  type LucideIcon,
  Mail,
  MessageSquare,
  Mic,
  Radio,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  TrendingUp,
} from 'lucide-react'

import { MarkdownRenderer } from '@/components/shared/MarkdownRenderer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useStreamingSocket } from '@/hooks/use-streaming-socket'
import { getSourceSandboxHistory } from '@/lib/api/endpoints'
import {
  STUDIO_CATEGORIES,
  STUDIO_DETAIL_LEVELS,
  STUDIO_LENGTH_LEVELS,
  STUDIO_MANNERS,
  STUDIO_TOOLS,
  type StudioCategory,
  type StudioTool,
  type StudioToolId,
  formatCommandLabel,
} from '@/lib/studio-tools'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'
import {
  type SandboxDetailLevel,
  type SandboxHistoryItem,
  type SandboxLengthLevel,
  type SandboxManner,
  type SourceType,
} from '@/types/api'

export interface PlaygroundViewProps {
  sourceType: SourceType
  sourceId: string
  sourceTitle: string
  activeLang: string
  prefillRequest?: { prompt: string; nonce: number } | null
}

const ICON_MAP: Record<StudioTool['iconName'], LucideIcon> = {
  Sparkles,
  MessageSquare,
  FileText,
  Briefcase,
  Mail,
  Highlighter,
  CheckSquare,
  HelpCircle,
  Search,
  Film,
  AudioLines,
  Lightbulb,
  AlignLeft,
  Radio,
  Mic,
  LineChart,
  TrendingUp,
}

const CONTEXT_OPTIONS = [
  { id: 'summary', label: 'Summary' },
  { id: 'transcript', label: 'Full Transcript' },
] as const

function OptionGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  cols = 3,
}: {
  label: string
  options: readonly { id: T; label: string }[]
  value: T
  onChange: (next: T) => void
  cols?: 2 | 3
}) {
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className={cn('grid gap-1', cols === 2 ? 'grid-cols-2' : 'grid-cols-3')}>
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            aria-pressed={value === opt.id}
            onClick={() => onChange(opt.id)}
            className={cn(
              'min-h-9 rounded-md border px-1 py-1.5 text-xs font-medium transition-colors',
              value === opt.id
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border text-muted-foreground hover:text-foreground',
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  )
}

interface StudioToolGridProps {
  tools: readonly StudioTool[]
  selectedTool: StudioToolId
  onSelect: (id: StudioToolId) => void
}

const StudioToolGrid = React.memo(function StudioToolGrid({
  tools,
  selectedTool,
  onSelect,
}: StudioToolGridProps) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {tools.map((tool) => {
        const Icon = ICON_MAP[tool.iconName]
        const isSelected = selectedTool === tool.id
        return (
          <button
            key={tool.id}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(tool.id)}
            className={cn(
              'flex min-h-11 items-center gap-2 rounded-lg border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isSelected
                ? 'border-primary bg-primary/[0.08] text-foreground'
                : 'border-border bg-background text-foreground/90 hover:border-foreground/25 hover:bg-accent/40',
            )}
          >
            <Icon
              className={cn(
                'h-4 w-4 shrink-0',
                isSelected ? 'text-primary' : 'text-muted-foreground',
              )}
            />
            <span className="min-w-0 flex-1 text-xs font-medium leading-snug">{tool.title}</span>
          </button>
        )
      })}
    </div>
  )
})

interface StudioOutputProps {
  output: string
  isStreaming: boolean
  label: string
  copied: boolean
  outputRef: React.RefObject<HTMLDivElement | null>
  onRegenerate: () => void
  onCopy: () => void
  onDownload: () => void
}

const StudioOutput = React.memo(function StudioOutput({
  output,
  isStreaming,
  label,
  copied,
  outputRef,
  onRegenerate,
  onCopy,
  onDownload,
}: StudioOutputProps) {
  return (
    <div ref={outputRef} className="space-y-3 border-t py-4">
      <div className="flex items-center justify-between gap-2 border-b border-border/80 pb-2.5">
        <div className="flex min-w-0 items-center gap-2">
          {isStreaming && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" />}
          <span className="truncate text-xs font-semibold text-foreground">{label}</span>
        </div>
        {!isStreaming && output && (
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onRegenerate}
              className="h-9 px-2 text-xs text-muted-foreground hover:text-foreground"
              aria-label="Regenerate"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onCopy}
              className="h-9 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onDownload}
              className="h-9 px-2 text-xs text-muted-foreground hover:text-foreground"
              aria-label="Download Markdown"
            >
              <Download className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>
      {output ? (
        <MarkdownRenderer
          content={output}
          className="prose-sm leading-relaxed prose-p:my-2 prose-ul:my-2"
        />
      ) : (
        <p className="py-2 text-xs text-muted-foreground">Drafting…</p>
      )}
    </div>
  )
})

const formatDate = (raw: string | null | undefined) => {
  if (!raw) return ''
  const d = new Date(raw)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function PlaygroundView({
  sourceType,
  sourceId,
  sourceTitle,
  activeLang,
  prefillRequest,
}: PlaygroundViewProps) {
  const { user, isAuthReady } = useAuth()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const { isStreaming, error: streamError, connect, abort } = useStreamingSocket('sandbox')

  const [subView, setSubView] = React.useState<'create' | 'history'>('create')
  const [category, setCategory] = React.useState<StudioCategory>('all')
  const [selectedTool, setSelectedTool] = React.useState<StudioToolId>('twitter_thread')
  const [customPrompt, setCustomPrompt] = React.useState('')

  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const [manner, setManner] = React.useState<SandboxManner>('writer')
  const [detailLevel, setDetailLevel] = React.useState<SandboxDetailLevel>('mid')
  const [lengthLevel, setLengthLevel] = React.useState<SandboxLengthLevel>('medium')
  const [contextBasis, setContextBasis] = React.useState<'summary' | 'transcript'>('summary')

  const [output, setOutput] = React.useState('')
  const [lastRunLabel, setLastRunLabel] = React.useState('')
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null)
  const [expandedKey, setExpandedKey] = React.useState<string | null>(null)

  const outputRef = React.useRef<HTMLDivElement>(null)
  const settingsRef = React.useRef<HTMLDivElement>(null)
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  React.useEffect(
    () => () => {
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current)
    },
    [],
  )
  React.useEffect(() => {
    if (settingsOpen) settingsRef.current?.scrollIntoView({ block: 'nearest' })
  }, [settingsOpen])
  React.useEffect(() => {
    if (isStreaming) outputRef.current?.scrollIntoView({ block: 'nearest' })
  }, [isStreaming])

  const lastPrefillRef = React.useRef(-1)
  const customRef = React.useRef<HTMLTextAreaElement | null>(null)

  React.useEffect(() => {
    if (!prefillRequest || prefillRequest.nonce === lastPrefillRef.current) return
    lastPrefillRef.current = prefillRequest.nonce
    setSubView('create')
    setCategory('all')
    setSelectedTool('custom')
    setCustomPrompt(prefillRequest.prompt)
    requestAnimationFrame(() => customRef.current?.focus())
  }, [prefillRequest])

  const filteredTools = React.useMemo(
    () => (category === 'all' ? STUDIO_TOOLS : STUDIO_TOOLS.filter((t) => t.category === category)),
    [category],
  )
  const activeTool = STUDIO_TOOLS.find((t) => t.id === selectedTool) ?? STUDIO_TOOLS[0]

  const historyQuery = useQuery<SandboxHistoryItem[]>({
    queryKey: ['sandbox-history', sourceType, sourceId, user?.uid],
    queryFn: () => getSourceSandboxHistory(sourceType, sourceId, { limit: 20 }),
    enabled: Boolean(user) && subView === 'history',
    staleTime: 30_000,
  })

  const runGeneration = React.useCallback(async () => {
    if (!user || isStreaming) return
    if (selectedTool === 'custom' && !customPrompt.trim()) {
      toast({ title: 'Enter a prompt first' })
      return
    }
    const command = selectedTool === 'custom' ? { prompt: customPrompt.trim() } : selectedTool
    setOutput('')
    setLastRunLabel(formatCommandLabel(command))
    await connect({
      path: '/sandbox/ws',
      requireAuth: true,
      payload: {
        source_type: sourceType,
        source_id: sourceId,
        command,
        manner,
        slider_detail: detailLevel,
        slider_length: lengthLevel,
        summary_lang: contextBasis === 'summary' ? activeLang : null,
      },
      onChunk: (chunk) => setOutput((p) => p + chunk),
      onComplete: () => {
        void queryClient.invalidateQueries({
          queryKey: ['sandbox-history', sourceType, sourceId, user.uid],
        })
        void queryClient.invalidateQueries({ queryKey: ['studio-history', user.uid] })
      },
      onError: (description) =>
        toast({ title: 'Generation failed', description, variant: 'destructive' }),
    })
  }, [
    activeLang,
    connect,
    contextBasis,
    customPrompt,
    detailLevel,
    isStreaming,
    lengthLevel,
    manner,
    queryClient,
    selectedTool,
    sourceId,
    sourceType,
    toast,
    user,
  ])

  const handleCopy = React.useCallback(
    async (text: string, key = '__live__') => {
      if (!text.trim()) return
      try {
        await navigator.clipboard.writeText(text)
        setCopiedKey(key)
        if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current)
        copyTimerRef.current = setTimeout(() => {
          setCopiedKey((c) => (c === key ? null : c))
          copyTimerRef.current = null
        }, 1800)
        toast({ title: 'Copied to clipboard', variant: 'success' })
      } catch {
        toast({ title: 'Could not copy text', variant: 'destructive' })
      }
    },
    [toast],
  )

  const downloadMd = React.useCallback(
    async (text: string, label: string) => {
      const mod = await import('@/lib/download')
      mod.downloadTextFile(
        `${mod.sanitizeFilename(sourceTitle)}-${mod.sanitizeFilename(label)}.md`,
        text,
        'text/markdown;charset=utf-8',
      )
    },
    [sourceTitle],
  )

  const handleLiveCopy = React.useCallback(() => {
    void handleCopy(output)
  }, [handleCopy, output])

  const handleLiveDownload = React.useCallback(() => {
    void downloadMd(output, lastRunLabel || activeTool.title)
  }, [activeTool.title, downloadMd, lastRunLabel, output])

  const handleRegenerate = React.useCallback(() => {
    void runGeneration()
  }, [runGeneration])

  const loginHref = `/u/login?next=${encodeURIComponent(`/${sourceType}/${sourceId}?tab=playground`)}`

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border/80 px-4 py-2">
        <div className="inline-flex items-center gap-1 rounded-md bg-muted p-0.5">
          {(
            [
              { id: 'create', label: 'Create', Icon: Sparkles },
              { id: 'history', label: 'History', Icon: History },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={subView === id}
              onClick={() => setSubView(id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors',
                subView === id
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
        {subView === 'create' && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={settingsOpen}
            onClick={() => setSettingsOpen((p) => !p)}
            className="h-9 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Settings</span>
          </Button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {subView === 'create' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tool categories">
              {STUDIO_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={category === cat.id}
                  onClick={() => {
                    setCategory(cat.id)
                    if (cat.id !== 'all' && activeTool.category !== cat.id) {
                      const first = STUDIO_TOOLS.find((tool) => tool.category === cat.id)
                      if (first) setSelectedTool(first.id)
                    }
                  }}
                  className={cn(
                    'min-h-9 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
                    category === cat.id
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground',
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <StudioToolGrid
              tools={filteredTools}
              selectedTool={selectedTool}
              onSelect={setSelectedTool}
            />

            <p className="text-xs leading-relaxed text-muted-foreground">{activeTool.description}</p>

            {selectedTool === 'custom' && (
              <Textarea
                ref={customRef}
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="Describe what you want to create from this source…"
                aria-label="Custom studio prompt"
                rows={4}
                className="text-base sm:text-sm"
              />
            )}

            <div>
              <button
                type="button"
                aria-expanded={settingsOpen}
                onClick={() => setSettingsOpen((p) => !p)}
                className="flex w-full items-center justify-between rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <span>
                  {STUDIO_MANNERS.find((m) => m.id === manner)?.label} ·{' '}
                  {STUDIO_DETAIL_LEVELS.find((d) => d.id === detailLevel)?.label} ·{' '}
                  {STUDIO_LENGTH_LEVELS.find((l) => l.id === lengthLevel)?.label} ·{' '}
                  {contextBasis === 'summary' ? 'Summary' : 'Full Transcript'}
                </span>
                <ChevronDown
                  className={cn('h-3.5 w-3.5 transition-transform', settingsOpen && 'rotate-180')}
                />
              </button>
              {settingsOpen && (
                <div
                  ref={settingsRef}
                  className="mt-2 space-y-3 rounded-lg border border-border bg-background p-3"
                >
                  <OptionGroup
                    label="Tone"
                    options={STUDIO_MANNERS}
                    value={manner}
                    onChange={setManner}
                  />
                  <OptionGroup
                    label="Detail"
                    options={STUDIO_DETAIL_LEVELS}
                    value={detailLevel}
                    onChange={setDetailLevel}
                  />
                  <OptionGroup
                    label="Length"
                    options={STUDIO_LENGTH_LEVELS}
                    value={lengthLevel}
                    onChange={setLengthLevel}
                  />
                  <OptionGroup
                    label="Context"
                    options={CONTEXT_OPTIONS}
                    value={contextBasis}
                    onChange={setContextBasis}
                    cols={2}
                  />
                </div>
              )}
            </div>

            {isAuthReady && !user ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-border bg-background p-3.5 text-left">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                      Sample output · Pull-Quote Blocks
                    </span>
                    <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                      Read-only preview
                    </Badge>
                  </div>
                  <blockquote className="border-l-2 border-primary/50 pl-3 text-xs leading-relaxed text-foreground/90">
                    “Every cited claim in Alphy exports cleanly to Markdown, Notion, Readwise, or
                    CSV with speaker name, episode date, and ±60s transcript context.”
                  </blockquote>
                  <p className="mt-2 font-mono text-[11px] text-muted-foreground">
                    Source: {sourceTitle} · Formats: .md · Notion · Readwise · CSV
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-background p-3.5 text-center">
                  <p className="mb-2.5 text-xs text-muted-foreground">
                    Sign in to generate custom Studio notes and exports.
                  </p>
                  <Button asChild size="sm" className="w-full">
                    <Link href={loginHref}>Sign in</Link>
                  </Button>
                </div>
              </div>
            ) : isStreaming ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={abort}
                className="h-11 w-full gap-1.5 text-sm"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop</span>
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                disabled={!isAuthReady || (selectedTool === 'custom' && !customPrompt.trim())}
                onClick={handleRegenerate}
                className="h-11 w-full gap-1.5 text-sm"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Generate {activeTool.title}</span>
              </Button>
            )}

            {streamError && !isStreaming && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                {streamError}
              </div>
            )}

            {(output || isStreaming) && (
              <StudioOutput
                output={output}
                isStreaming={isStreaming}
                label={lastRunLabel || activeTool.title}
                copied={copiedKey === '__live__'}
                outputRef={outputRef}
                onRegenerate={handleRegenerate}
                onCopy={handleLiveCopy}
                onDownload={handleLiveDownload}
              />
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {!isAuthReady ? (
              <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading history…
              </div>
            ) : !user ? (
              <div className="rounded-lg border border-border bg-background p-4 text-center">
                <p className="mb-3 text-xs text-muted-foreground">Sign in to view past creations.</p>
                <Button asChild size="sm">
                  <Link href={loginHref}>Sign in</Link>
                </Button>
              </div>
            ) : historyQuery.isLoading ? (
              <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading history…
              </div>
            ) : historyQuery.isError ? (
              <div className="rounded-lg border border-border bg-background p-4 text-center text-xs text-muted-foreground">
                <p className="mb-2">Could not load creation history.</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void historyQuery.refetch()}
                >
                  Try again
                </Button>
              </div>
            ) : !historyQuery.data?.length ? (
              <div className="rounded-lg border border-border bg-background p-5 text-center text-xs text-muted-foreground">
                No creations on this source yet.
              </div>
            ) : (
              historyQuery.data.map((item, idx) => {
                const key = String(item.id ?? `${idx}-${item.created_at ?? ''}`)
                const label = formatCommandLabel(item.request.command)
                const open = expandedKey === key
                const dateLabel = formatDate(item.created_at)
                return (
                  <div
                    key={key}
                    className="rounded-xl border border-border bg-background p-3.5 shadow-sm"
                  >
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setExpandedKey((c) => (c === key ? null : key))}
                      className="flex w-full items-start justify-between gap-2 text-left"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="truncate text-xs font-semibold text-foreground">{label}</div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.request.manner && (
                            <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                              {item.request.manner}
                            </Badge>
                          )}
                          {item.request.slider_length && (
                            <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                              {item.request.slider_length}
                            </Badge>
                          )}
                          {dateLabel && (
                            <span className="text-[11px] text-muted-foreground">{dateLabel}</span>
                          )}
                        </div>
                      </div>
                      <ChevronDown
                        className={cn(
                          'mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform',
                          open && 'rotate-180',
                        )}
                      />
                    </button>
                    {open && (
                      <div className="mt-3 space-y-3 border-t border-border/80 pt-3">
                        <MarkdownRenderer
                          content={item.response}
                          className="prose-sm leading-relaxed prose-p:my-2 prose-ul:my-2"
                        />
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleCopy(item.response, key)}
                            className="h-9 gap-1 px-2.5 text-xs"
                          >
                            {copiedKey === key ? (
                              <Check className="h-3 w-3 text-primary" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>{copiedKey === key ? 'Copied' : 'Copy'}</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void downloadMd(item.response, label)}
                            className="h-9 gap-1 px-2.5 text-xs"
                          >
                            <Download className="h-3 w-3" />
                            <span>.md</span>
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>
    </div>
  )
}

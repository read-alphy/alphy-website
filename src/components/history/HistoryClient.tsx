'use client'

import { memo, useCallback, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useInfiniteQuery } from '@tanstack/react-query'
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react'

import { AuthorizationGate } from '@/components/shared/AuthorizationGate'
import { ServiceUnavailableState } from '@/components/shared/ServiceUnavailableState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { getSandboxHistory } from '@/lib/api/endpoints'
import { downloadTextFile, sanitizeFilename } from '@/lib/download'
import { getSourceTypeMeta, type SourceTypeMeta } from '@/lib/media-url'
import { STUDIO_TOOLS, formatCommandLabel } from '@/lib/studio-tools'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'
import { type SandboxHistoryItem } from '@/types/api'

const loadMarkdownRenderer = () =>
  import('@/components/shared/MarkdownRenderer').then((m) => m.MarkdownRenderer)

const LazyMarkdownRenderer = dynamic(loadMarkdownRenderer, {
  ssr: false,
  loading: () => <Skeleton className="h-24 w-full max-w-[68ch] rounded-lg" />,
})

const PAGE_SIZE = 20

const DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

const formatDate = (raw?: string | null) => {
  if (!raw) return null
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? null : DATE_FORMATTER.format(d)
}

interface IndexedHistoryEntry {
  key: string
  item: SandboxHistoryItem
  cmdKey: string
  cmdLabel: string
  searchText: string
  meta: SourceTypeMeta
  dateLabel: string | null
  studioHref: string
  preview: string
}

const HistoryEntryCard = memo(function HistoryEntryCard({
  entry,
  isExpanded,
  onToggleExpand,
  onCopy,
  onDownload,
  onPreloadMarkdown,
}: {
  entry: IndexedHistoryEntry
  isExpanded: boolean
  onToggleExpand: (key: string) => void
  onCopy: (content: string) => void
  onDownload: (item: SandboxHistoryItem) => void
  onPreloadMarkdown: () => void
}) {
  const { item, key, cmdLabel, meta, dateLabel, studioHref, preview } = entry
  return (
    <article className="min-w-0 py-6 [overflow-wrap:anywhere]">
      <CardHeader className="space-y-2.5 p-0 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary" className="font-medium">
              {cmdLabel}
            </Badge>
            <span
              className={cn(
                'rounded-md border px-2 py-0.5 text-[11px] font-medium',
                meta.badgeClass,
              )}
            >
              {meta.shortLabel}
            </span>
            {item.request.manner ? (
              <Badge variant="outline" className="text-[11px] capitalize">
                {item.request.manner}
              </Badge>
            ) : null}
            {dateLabel ? <span className="text-xs text-muted-foreground">{dateLabel}</span> : null}
          </div>
          <div className="-ml-2 flex flex-wrap items-center gap-1.5 sm:ml-0">
            <Button type="button" variant="ghost" size="sm" onClick={() => onCopy(item.response)}>
              <Copy className="h-3.5 w-3.5" />
              Copy
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Download Markdown"
              onClick={() => onDownload(item)}
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href={studioHref}>
                Open in Studio
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
        <div className="space-y-0.5">
          <h2 className="font-serif text-2xl font-semibold leading-snug text-foreground">
            {item.title?.trim() || `${meta.label} (${item.source_id})`}
          </h2>
          {item.creator_name || item.creator ? (
            <p className="text-xs text-muted-foreground">{item.creator_name || item.creator}</p>
          ) : null}
        </div>
      </CardHeader>
      <div className="space-y-3">
        {isExpanded ? (
          <div className="overflow-x-auto">
            <LazyMarkdownRenderer content={item.response} className="max-w-[68ch] text-base" />
          </div>
        ) : (
          <p className="line-clamp-3 max-w-[68ch] text-sm leading-relaxed text-muted-foreground">
            {preview}
          </p>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onToggleExpand(key)}
          onPointerEnter={onPreloadMarkdown}
          onFocus={onPreloadMarkdown}
          aria-expanded={isExpanded}
          className="-ml-2 h-9 px-2 text-sm text-primary"
        >
          {isExpanded ? (
            <>
              <ChevronUp />
              Collapse
            </>
          ) : (
            <>
              <ChevronDown />
              Expand full output
            </>
          )}
        </Button>
      </div>
    </article>
  )
})

export function HistoryClient() {
  const { user, isAuthReady } = useAuth()
  const { toast } = useToast()

  const history = useInfiniteQuery({
    queryKey: ['studio-history', user?.uid],
    enabled: isAuthReady && Boolean(user),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => getSandboxHistory({ limit: PAGE_SIZE, offset: pageParam }),
    getNextPageParam: (page, _, offset) =>
      page.length === PAGE_SIZE ? offset + page.length : undefined,
    staleTime: 60_000,
    retry: false,
  })

  const indexedItems = useMemo<IndexedHistoryEntry[]>(() => {
    const flat = history.data?.pages.flat() ?? []
    return flat.map((item, idx) => {
      const cmdKey = typeof item.request.command === 'string' ? item.request.command : 'custom'
      const cmdLabel = formatCommandLabel(item.request.command)
      const prompt = typeof item.request.command === 'string' ? '' : item.request.command.prompt
      const key =
        item.id !== undefined && item.id !== null
          ? String(item.id)
          : `${item.source_type}-${item.source_id}-${item.created_at ?? idx}-${idx}`
      const preview =
        item.response.slice(0, 500).replace(/(^|\n)#+\s|\*\*|__|\x60/g, '') +
        (item.response.length > 500 ? '…' : '')
      return {
        key,
        item,
        cmdKey,
        cmdLabel,
        searchText:
          `${prompt} ${cmdLabel} ${item.title || ''} ${item.creator_name || item.creator || ''} ${item.response || ''}`.toLowerCase(),
        meta: getSourceTypeMeta(item.source_type),
        dateLabel: formatDate(item.created_at),
        studioHref: `/${encodeURIComponent(item.source_type)}/${encodeURIComponent(item.source_id)}?tab=playground`,
        preview,
      }
    })
  }, [history.data])

  const [query, setQuery] = useState('')
  const [toolFilter, setToolFilter] = useState('all')
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return indexedItems.filter((entry) => {
      if (toolFilter !== 'all' && entry.cmdKey !== toolFilter) return false
      return !q || entry.searchText.includes(q)
    })
  }, [indexedItems, query, toolFilter])

  const toggleExpand = useCallback((key: string) => {
    setExpanded((p) => {
      const n = new Set(p)
      if (n.has(key)) n.delete(key)
      else n.add(key)
      return n
    })
  }, [])

  const copyOutput = useCallback(
    (content: string) => {
      void navigator.clipboard
        .writeText(content)
        .then(() => toast({ title: 'Copied to clipboard', variant: 'success' }))
        .catch(() => toast({ title: 'Copy failed', variant: 'destructive' }))
    },
    [toast],
  )

  const downloadOutput = useCallback((item: SandboxHistoryItem) => {
    downloadTextFile(
      `${sanitizeFilename(item.title || `${item.source_type}-${item.source_id}`)}-${sanitizeFilename(formatCommandLabel(item.request.command))}.md`,
      item.response,
      'text/markdown;charset=utf-8',
    )
  }, [])

  const preloadMarkdown = useCallback(() => {
    void loadMarkdownRenderer()
  }, [])

  if (!isAuthReady) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-10 sm:px-6">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    )
  }
  if (!user) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
        <AuthorizationGate
          mode="auth-required"
          nextPath="/history"
          title="Sign in to view Studio History"
          description="Your generated threads, briefs, newsletters, and custom prompts appear here."
        />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <h1 className="font-serif text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
        Studio History
      </h1>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              history.hasNextPage ? 'Search loaded results…' : 'Search titles, prompts, or text…'
            }
            className="pl-9"
            aria-label="Search Studio history"
          />
        </div>
        <div className="w-full sm:w-56">
          <Select value={toolFilter} onValueChange={setToolFilter}>
            <SelectTrigger aria-label="Filter by Studio tool">
              <SelectValue placeholder="All tools" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All tools</SelectItem>
              {STUDIO_TOOLS.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {history.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-36 w-full rounded-xl" />
          ))}
        </div>
      ) : !history.data ? (
        <ServiceUnavailableState
          title="Could not load Studio History"
          detail={history.error?.message}
          onRetry={() => void history.refetch()}
          isRetrying={history.isFetching}
        />
      ) : !indexedItems.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Sparkles className="h-5 w-5" />
            </div>
            <p className="font-serif text-lg font-semibold text-foreground">No Studio runs yet</p>
            <p className="max-w-[42ch] text-sm text-muted-foreground">
              Open any source and use the Studio tab to generate threads, briefs, or newsletters.
            </p>
            <Button asChild variant="outline" className="mt-1">
              <Link href="/explore">Explore Archive</Link>
            </Button>
          </CardContent>
        </Card>
      ) : !filtered.length ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No history entries match your filter.
          </CardContent>
        </Card>
      ) : (
        <div className="divide-y border-y">
          {filtered.map((entry) => (
            <HistoryEntryCard
              key={entry.key}
              entry={entry}
              isExpanded={expanded.has(entry.key)}
              onToggleExpand={toggleExpand}
              onCopy={copyOutput}
              onDownload={downloadOutput}
              onPreloadMarkdown={preloadMarkdown}
            />
          ))}
        </div>
      )}
      {history.data && history.error && (
        <p role="alert" className="text-center text-sm text-destructive">
          {history.error.message}
        </p>
      )}
      {history.hasNextPage && (
        <div className="flex justify-center pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void history.fetchNextPage()}
            disabled={history.isFetching}
          >
            {history.isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin" />}Load more
          </Button>
        </div>
      )}
    </div>
  )
}

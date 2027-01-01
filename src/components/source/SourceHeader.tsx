'use client'

import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Bookmark,
  Check,
  Clock,
  Download,
  ExternalLink,
  FolderPlus,
  Languages,
  Link2,
  Loader2,
  Play,
  Plus,
  Share2,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  createPlaylist,
  getBookmarkStatus,
  getPlaylistDetail,
  getPlaylists,
  setBookmarkStatus,
  setSourceVisibility,
  updatePlaylist,
} from '@/lib/api/endpoints'
import { countWords, formatSeconds } from '@/lib/format-timestamp'
import { LANGUAGE_OPTIONS, getLanguageName } from '@/lib/languages'
import { PlatformIcon } from '@/components/shared/PlatformIcon'
import { getExternalSourceUrl, getSourceTypeMeta } from '@/lib/media-url'
import { type TranscriptSegment } from '@/lib/parse-transcript'
import { cn } from '@/lib/utils'
import { useAuthSession } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'
import {
  type ChapterSummary,
  type PlaylistShallow,
  type SourceDetail,
  type SummaryItem,
} from '@/types/api'

export interface SourceHeaderProps {
  source: SourceDetail
  activeSummary: SummaryItem | null
  activeLang: string
  pendingLang: string | null
  segments: TranscriptSegment[]
  getCurrentTime: () => number | null
  isPlayerOpen: boolean
  isPlayable: boolean
  onLanguageChange: (lang: string) => void
  onRequestTranslation: (lang: string) => Promise<void>
  onTogglePlayer: () => void
  onPreloadPlayer?: () => void
  onVisibilityUpdated: (isPublic: boolean) => void
}

const stripUploadExt = (t: string) =>
  t.replace(/\.(mp3|wav|m4a|mp4|ogg|oga|flac|webm|aac|opus)$/i, '').trim()

function estimateReadMinutes(summary: SummaryItem | null, segments: TranscriptSegment[]): number {
  const chunks: string[] = []
  if (summary?.key_takeaways) {
    for (const takeaway of summary.key_takeaways) {
      if (takeaway) chunks.push(takeaway)
    }
  }
  const shape = summary?.summary_prettified ?? summary?.summary
  if (typeof shape === 'string') {
    chunks.push(shape)
  } else if (shape) {
    const items = Array.isArray(shape) ? shape : Object.values(shape)
    for (const item of items) {
      if (typeof item === 'string') {
        chunks.push(item)
      } else if (item && typeof item === 'object') {
        const ch = item as ChapterSummary
        if (ch.title) chunks.push(ch.title)
        if (typeof ch.summary === 'string') {
          chunks.push(ch.summary)
        } else if (Array.isArray(ch.summary)) {
          for (const line of ch.summary) {
            if (line) chunks.push(line)
          }
        }
      }
    }
  }
  for (const seg of segments) {
    if (seg.text) chunks.push(seg.text)
  }
  const words = countWords(chunks)
  return words === 0 ? 0 : Math.max(1, Math.ceil(words / 210))
}

export const SourceHeader = React.memo(function SourceHeader({
  source,
  activeSummary,
  activeLang,
  pendingLang,
  segments,
  getCurrentTime,
  isPlayerOpen,
  isPlayable,
  onLanguageChange,
  onRequestTranslation,
  onTogglePlayer,
  onPreloadPlayer,
  onVisibilityUpdated,
}: SourceHeaderProps) {
  const { user } = useAuthSession()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const [isPublic, setIsPublic] = React.useState(Boolean(source.is_public))
  const [busy, setBusy] = React.useState({ vis: false, lang: false, arcCreate: false })
  const [arcOpen, setArcOpen] = React.useState(false)
  const [shareTime, setShareTime] = React.useState<number | null>(null)
  const [addingArcUid, setAddingArcUid] = React.useState<string | null>(null)
  const [addedArcs, setAddedArcs] = React.useState<Record<string, boolean>>({})
  const [newArcName, setNewArcName] = React.useState('')
  const [saving, setSaving] = React.useState(false)
  const [optimisticBookmark, setOptimisticBookmark] = React.useState<boolean | null>(null)

  React.useEffect(() => {
    setIsPublic(Boolean(source.is_public))
  }, [source.is_public])

  React.useEffect(() => {
    setOptimisticBookmark(null)
    setAddedArcs({})
  }, [source.source_type, source.source_id])

  const meta = getSourceTypeMeta(source.source_type)
  const rawTitle = source.title?.trim() || 'Untitled Source'
  const displayTitle = source.source_type === 'up' ? stripUploadExt(rawTitle) || rawTitle : rawTitle
  const externalUrl = getExternalSourceUrl(source.source_type, source.source_id)
  const readMins = React.useMemo(
    () => estimateReadMinutes(activeSummary, segments),
    [activeSummary, segments],
  )

  const canBookmark = Boolean(user) && source.source_type !== 'up'
  const isOwner = Boolean(user && (user.uid === source.submitter_id || source.source_type === 'up'))

  const bookmarkQuery = useQuery<{ is_bookmark: boolean }>({
    queryKey: ['bookmark', source.source_type, source.source_id, user?.uid],
    queryFn: () => getBookmarkStatus(source.source_type, source.source_id),
    enabled: canBookmark,
    staleTime: 60_000,
  })
  const isBookmarked = optimisticBookmark ?? Boolean(bookmarkQuery.data?.is_bookmark)

  const toggleBookmark = async () => {
    if (!canBookmark || saving) return
    setSaving(true)
    const next = !isBookmarked
    setOptimisticBookmark(next)
    try {
      await setBookmarkStatus(source.source_type, source.source_id, next)
      queryClient.setQueryData(['bookmark', source.source_type, source.source_id, user?.uid], {
        is_bookmark: next,
      })
      void queryClient.invalidateQueries({ queryKey: ['library', user?.uid, 'bookmarks'] })
      toast({ title: next ? 'Saved to bookmarks' : 'Removed from bookmarks', variant: 'success' })
    } catch {
      toast({ title: 'Could not update bookmark', variant: 'destructive' })
    } finally {
      setOptimisticBookmark(null)
      setSaving(false)
    }
  }

  const toggleVisibility = async (nextPublic: boolean) => {
    if (!isOwner || busy.vis) return
    const prev = isPublic
    setIsPublic(nextPublic)
    setBusy((b) => ({ ...b, vis: true }))
    try {
      await setSourceVisibility(source.source_type, source.source_id, nextPublic)
      onVisibilityUpdated(nextPublic)
      toast({ title: nextPublic ? 'Source is now public' : 'Source is now private', variant: 'success' })
    } catch {
      setIsPublic(prev)
      toast({ title: 'Could not update visibility', variant: 'destructive' })
    } finally {
      setBusy((b) => ({ ...b, vis: false }))
    }
  }

  const summaries = React.useMemo(() => source.summaries ?? [], [source.summaries])
  const langSet = React.useMemo(() => new Set(summaries.map((s) => s.lang.toLowerCase())), [summaries])
  const translatable = React.useMemo(
    () => LANGUAGE_OPTIONS.filter(([c]) => !langSet.has(c.toLowerCase())),
    [langSet],
  )

  const selectLang = async (code: string) => {
    if (langSet.has(code.toLowerCase())) {
      onLanguageChange(code)
      return
    }
    if (!user) {
      toast({ title: 'Sign in to translate into new languages' })
      return
    }
    setBusy((b) => ({ ...b, lang: true }))
    try {
      await onRequestTranslation(code)
      toast({ title: `Translating to ${getLanguageName(code)}`, variant: 'success' })
    } catch (err) {
      toast({
        title: 'Translation failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      })
    } finally {
      setBusy((b) => ({ ...b, lang: false }))
    }
  }

  const playlistsQuery = useQuery<PlaylistShallow[]>({
    queryKey: ['my-playlists', user?.uid],
    queryFn: () => getPlaylists({ only_my: true, limit: 50 }),
    enabled: Boolean(user) && arcOpen,
    staleTime: 30_000,
  })

  const prefetchArc = React.useCallback(
    (arcUid: string) => {
      void queryClient.prefetchQuery({
        queryKey: ['arc', arcUid],
        queryFn: () => getPlaylistDetail(arcUid),
        staleTime: 30_000,
      })
    },
    [queryClient],
  )

  const addToArc = async (arc: PlaylistShallow) => {
    setAddingArcUid(arc.uid)
    try {
      const detail = await queryClient.fetchQuery({
        queryKey: ['arc', arc.uid],
        queryFn: () => getPlaylistDetail(arc.uid),
        staleTime: 30_000,
      })
      const tracks = detail.tracks ?? []
      if (tracks.some((t) => t.source_type === source.source_type && t.source_id === source.source_id)) {
        setAddedArcs((p) => ({ ...p, [arc.uid]: true }))
        toast({ title: `Already in "${arc.name}"` })
        return
      }
      await updatePlaylist(arc.uid, {
        name: detail.name,
        description: detail.description ?? '',
        sources: [
          ...tracks.map((t) => ({ source_type: t.source_type, source_id: t.source_id })),
          { source_type: source.source_type, source_id: source.source_id },
        ],
      })
      setAddedArcs((p) => ({ ...p, [arc.uid]: true }))
      void queryClient.invalidateQueries({ queryKey: ['arc', arc.uid] })
      void queryClient.invalidateQueries({ queryKey: ['library', user?.uid, 'arcs'] })
      toast({ title: `Added to "${arc.name}"`, variant: 'success' })
    } catch (err) {
      toast({
        title: 'Could not add to Arc',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      })
    } finally {
      setAddingArcUid(null)
    }
  }

  const createArc = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = newArcName.trim()
    if (!name || busy.arcCreate) return
    setBusy((b) => ({ ...b, arcCreate: true }))
    try {
      const created = await createPlaylist({
        name,
        description: '',
        sources: [{ source_type: source.source_type, source_id: source.source_id }],
        is_public: false,
      })
      setNewArcName('')
      setAddedArcs((p) => ({ ...p, [created.uid]: true }))
      void queryClient.invalidateQueries({ queryKey: ['my-playlists', user?.uid] })
      void queryClient.invalidateQueries({ queryKey: ['library', user?.uid, 'arcs'] })
      toast({ title: `Created "${name}"`, variant: 'success' })
    } catch (err) {
      toast({
        title: 'Could not create Arc',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      })
    } finally {
      setBusy((b) => ({ ...b, arcCreate: false }))
    }
  }

  const copyShare = async (includeTs: boolean) => {
    if (typeof window === 'undefined') return
    const base = `${window.location.origin}/${source.source_type}/${source.source_id}`
    const time = includeTs ? (getCurrentTime() ?? shareTime) : null
    try {
      await navigator.clipboard.writeText(
        time !== null ? `${base}?t=${Math.max(0, Math.floor(time))}` : base,
      )
      toast({
        title: time !== null ? `Link copied at ${formatSeconds(time)}` : 'Link copied',
        variant: 'success',
      })
    } catch {
      toast({ title: 'Could not copy link', variant: 'destructive' })
    }
  }

  const runDownload = async (format: 'md' | 'ts-txt' | 'plain-txt' | 'srt') => {
    const mod = await import('@/lib/download')
    const baseFile = mod.sanitizeFilename(displayTitle)
    if (format === 'md') {
      mod.downloadTextFile(
        `${baseFile}.md`,
        mod.buildMarkdownExport({ source, summary: activeSummary, segments }),
        'text/markdown;charset=utf-8',
      )
    } else if (format === 'ts-txt') {
      mod.downloadTextFile(`${baseFile}-timestamped.txt`, mod.buildTimestampedTxt(segments))
    } else if (format === 'plain-txt') {
      mod.downloadTextFile(`${baseFile}.txt`, mod.buildPlainTxt(segments))
    } else if (source.transcript) {
      mod.downloadTextFile(
        `${baseFile}.srt`,
        source.transcript,
        'application/x-subrip;charset=utf-8',
      )
    }
  }

  return (
    <header className="pb-12 lg:pb-14">
      <h1 className="text-balance text-[2.625rem] leading-none sm:text-5xl sm:leading-none xl:text-[4rem]">
        {displayTitle}
      </h1>

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <PlatformIcon type={source.source_type} />
          {meta.label}
        </span>
        {source.source_mins != null && Number.isFinite(source.source_mins) && source.source_mins > 0 && (
          <span className="tabular-nums">{Math.max(1, Math.round(source.source_mins))} min</span>
        )}
        {source.creator_name && <span>{source.creator_name}</span>}
        {readMins > 0 && <span className="tabular-nums">{readMins} min read</span>}
        {source.source_type === 'up' && <span>{isPublic ? 'Public' : 'Private'}</span>}
        {externalUrl && (
          <a
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            Open original
            <ExternalLink className="size-4" aria-hidden="true" />
          </a>
        )}
      </div>

      <div className="mt-7 flex flex-wrap items-center gap-2">
        {isPlayable && (
          <Button
            type="button"
            variant={isPlayerOpen ? 'secondary' : 'default'}
            size="sm"
            onPointerEnter={onPreloadPlayer}
            onFocus={onPreloadPlayer}
            onClick={onTogglePlayer}
            className="h-[42px] gap-2 px-3.5 text-base"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>{isPlayerOpen ? 'Hide player' : 'Play'}</span>
          </Button>
        )}

        <Select
          value={activeLang}
          onValueChange={(v) => void selectLang(v)}
          disabled={busy.lang || (!summaries.length && !user)}
        >
          <SelectTrigger
            aria-label="Summary language"
            className="w-auto min-w-[96px] max-w-full gap-2 border-transparent bg-secondary text-base [&>svg:first-child]:hidden sm:[&>svg:first-child]:block"
          >
            {busy.lang ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
            ) : (
              <Languages className="h-3.5 w-3.5 text-muted-foreground" />
            )}
            <SelectValue placeholder="Language">{getLanguageName(activeLang)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {summaries.length > 0 && (
              <SelectGroup>
                <SelectLabel>Available</SelectLabel>
                {summaries.map((item) => (
                  <SelectItem key={item.lang} value={item.lang}>
                    {getLanguageName(item.lang)}
                    {item.complete === false || item.lang === pendingLang ? ' (Generating…)' : ''}
                  </SelectItem>
                ))}
              </SelectGroup>
            )}
            {user && translatable.length > 0 && (
              <>
                {summaries.length > 0 && <SelectSeparator />}
                <SelectGroup>
                  <SelectLabel>Translate</SelectLabel>
                  {translatable.map(([code, name]) => (
                    <SelectItem key={code} value={code}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </>
            )}
          </SelectContent>
        </Select>

        {canBookmark && (
          <Button
            type="button"
            variant={'secondary'}
            size="sm"
            onClick={() => void toggleBookmark()}
            disabled={saving || bookmarkQuery.isLoading}
            aria-pressed={isBookmarked}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark source'}
            className="h-[42px] gap-2 px-3.5 text-base"
          >
            <Bookmark className={cn('h-3.5 w-3.5', isBookmarked && 'fill-primary text-primary')} />
            <span className="hidden sm:inline">{isBookmarked ? 'Remove bookmark' : 'Bookmark'}</span>
          </Button>
        )}

        {user && (
          <Popover open={arcOpen} onOpenChange={setArcOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-[42px] gap-2 px-3.5 text-base"
                aria-label="Add to Arc"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Add to Arc</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" aria-label="Add to Arc" className="w-72 space-y-3 p-3">
              <div className="text-sm text-foreground">Add to Arc</div>
              <div className="max-h-48 space-y-1 overflow-y-auto">
                {playlistsQuery.isLoading ? (
                  <div className="flex items-center justify-center py-4 text-sm text-muted-foreground">
                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                    Loading Arcs…
                  </div>
                ) : playlistsQuery.isError ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void playlistsQuery.refetch()}
                  >
                    Retry loading Arcs
                  </Button>
                ) : playlistsQuery.data?.length ? (
                  playlistsQuery.data.map((arc) => {
                    const adding = addingArcUid === arc.uid
                    return (
                      <button
                        key={arc.uid}
                        type="button"
                        disabled={!!addingArcUid || addedArcs[arc.uid]}
                        onMouseEnter={() => prefetchArc(arc.uid)}
                        onFocus={() => prefetchArc(arc.uid)}
                        onClick={() => void addToArc(arc)}
                        className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-60"
                      >
                        <span className="truncate">{arc.name}</span>
                        {adding ? (
                          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                        ) : addedArcs[arc.uid] ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                        ) : (
                          <Plus className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        )}
                      </button>
                    )
                  })
                ) : (
                  <p className="py-2 text-sm text-muted-foreground">No Arcs yet. Create one below.</p>
                )}
              </div>
              <form
                onSubmit={(e) => void createArc(e)}
                className="flex gap-1.5 border-t border-border pt-2.5"
              >
                <Input
                  value={newArcName}
                  onChange={(e) => setNewArcName(e.target.value)}
                  placeholder="New Arc name"
                  aria-label="New Arc name"
                  className="h-10 text-base sm:text-sm"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={!newArcName.trim() || busy.arcCreate}
                  className="h-10 shrink-0 px-2.5 text-sm"
                >
                  {busy.arcCreate ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Create'}
                </Button>
              </form>
            </PopoverContent>
          </Popover>
        )}

        <DropdownMenu
          onOpenChange={(open) => {
            if (open) setShareTime(getCurrentTime())
          }}
        >
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-[42px] gap-2 px-3.5 text-base"
              aria-label="Share source"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Share</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onClick={() => void copyShare(false)}>
              <Link2 className="h-4 w-4" />
              <span>Copy link</span>
            </DropdownMenuItem>
            {shareTime !== null && (
              <DropdownMenuItem onClick={() => void copyShare(true)}>
                <Clock className="h-4 w-4" />
                <span>Copy link at {formatSeconds(shareTime)}</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-[42px] gap-2 px-3.5 text-base"
              aria-label="Download transcript or summary"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Download</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuLabel>Export format</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {(
              [
                { label: 'Editorial Markdown (.md)', disabled: false, format: 'md' },
                {
                  label: 'Timestamped Transcript (.txt)',
                  disabled: !segments.length,
                  format: 'ts-txt',
                },
                {
                  label: 'Plain Transcript (.txt)',
                  disabled: !segments.length,
                  format: 'plain-txt',
                },
                {
                  label: 'Subtitles (.srt)',
                  disabled: !source.transcript?.trim(),
                  format: 'srt',
                },
              ] as const
            ).map((item) => (
              <DropdownMenuItem
                key={item.label}
                disabled={item.disabled}
                onClick={() => void runDownload(item.format)}
              >
                {item.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {isOwner && (
          <div className="ml-auto flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1">
            <Label
              htmlFor="source-visibility-switch"
              className="cursor-pointer text-sm text-muted-foreground"
            >
              {isPublic ? 'Public' : 'Private'}
            </Label>
            <Switch
              id="source-visibility-switch"
              checked={isPublic}
              disabled={busy.vis}
              onCheckedChange={(c) => void toggleVisibility(c)}
            />
          </div>
        )}
      </div>
    </header>
  )
})

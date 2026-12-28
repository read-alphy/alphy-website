'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Link2,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'

import { AuthorizationGate } from '@/components/shared/AuthorizationGate'
import { HighlightText } from '@/components/shared/HighlightText'
import { ServiceUnavailableState } from '@/components/shared/ServiceUnavailableState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api/client'
import {
  createPlaylist,
  deletePlaylist,
  getPlaylistDetail,
  getSources,
  setPlaylistVisibility,
  submitSourceUrl,
  updatePlaylist,
} from '@/lib/api/endpoints'
import { getSourceTypeMeta, parseMediaUrl } from '@/lib/media-url'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'
import { type PlaylistDetail, type SourceShallow, type SourceType } from '@/types/api'

export interface ArcEditorClientProps {
  mode: 'create' | 'edit'
  arcId?: string
}

interface SelectedEpisode {
  source_type: SourceType
  source_id: string
  title: string
  creator_name: string | null
}

interface ArcFormErrors {
  name?: string
  description?: string
}

const epKey = (type: SourceType, id: string) => `${type}:${id}`

function validateArc(name: string, description: string): ArcFormErrors {
  const errors: ArcFormErrors = {}
  const trimmedName = name.trim()
  const trimmedDesc = description.trim()
  if (trimmedName.length < 2) {
    errors.name = 'Name must be at least 2 characters.'
  } else if (trimmedName.length > 120) {
    errors.name = 'Max 120 characters.'
  }
  if (trimmedDesc.length > 600) {
    errors.description = 'Max 600 characters.'
  }
  return errors
}

const DescriptionField = React.memo(function DescriptionField({
  value,
  error,
  inputRef,
  onChange,
}: {
  value: string
  error?: string
  inputRef: React.RefObject<HTMLTextAreaElement | null>
  onChange: (next: string) => void
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor="arc-description">Description</Label>
        <span className="font-mono text-xs text-muted-foreground">{value.length}/600</span>
      </div>
      <Textarea
        ref={inputRef}
        id="arc-description"
        rows={3}
        maxLength={600}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'arc-description-error' : undefined}
        placeholder="What connects these episodes? (optional)"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? (
        <p role="alert" id="arc-description-error" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
})

const SelectedEpisodesList = React.memo(function SelectedEpisodesList({
  episodes,
  onMove,
  onRemove,
}: {
  episodes: SelectedEpisode[]
  onMove: (index: number, delta: -1 | 1) => void
  onRemove: (index: number) => void
}) {
  if (episodes.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
        Choose an episode from the archive or paste a link.
      </div>
    )
  }

  return (
    <ol className="divide-y divide-border rounded-xl border border-border">
      {episodes.map((ep, idx) => {
        const meta = getSourceTypeMeta(ep.source_type)
        return (
          <li
            key={epKey(ep.source_type, ep.source_id)}
            className="flex items-center gap-1.5 px-2 py-2 sm:gap-3 sm:px-3.5"
          >
            <span className="w-5 shrink-0 font-mono text-xs text-muted-foreground">
              {idx + 1}.
            </span>
            <Badge
              variant="outline"
              className={cn('hidden shrink-0 text-[11px] sm:inline-flex', meta.badgeClass)}
            >
              {meta.shortLabel}
            </Badge>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-medium text-foreground [overflow-wrap:anywhere]">
                {ep.title}
              </p>
              {ep.creator_name ? (
                <p className="truncate text-xs text-muted-foreground">{ep.creator_name}</p>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                disabled={idx === 0}
                onClick={() => onMove(idx, -1)}
                aria-label={`Move ${ep.title} up`}
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                disabled={idx === episodes.length - 1}
                onClick={() => onMove(idx, 1)}
                aria-label={`Move ${ep.title} down`}
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9 text-muted-foreground hover:text-destructive"
                onClick={() => onRemove(idx)}
                aria-label={`Remove ${ep.title}`}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </li>
        )
      })}
    </ol>
  )
})

const ArchiveResultsList = React.memo(function ArchiveResultsList({
  sources,
  selectedKeys,
  archiveQuery,
  onToggle,
}: {
  sources: SourceShallow[]
  selectedKeys: Set<string>
  archiveQuery: string
  onToggle: (src: SourceShallow) => void
}) {
  return (
    <div
      aria-label="Archive results"
      role="group"
      className="max-h-[50dvh] divide-y overflow-y-auto rounded-xl border bg-card"
    >
      {sources.map((source) => {
        const key = epKey(source.source_type, source.source_id)
        const selected = selectedKeys.has(key)
        return (
          <button
            key={key}
            type="button"
            aria-pressed={selected}
            onClick={() => onToggle(source)}
            className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-pressed:bg-accent"
          >
            <span className="min-w-0 flex-1 space-y-1">
              <span className="line-clamp-2 text-sm font-semibold [overflow-wrap:anywhere]">
                <HighlightText text={source.title || source.source_id} query={archiveQuery} />
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {getSourceTypeMeta(source.source_type).label}
                {source.creator_name && ' · ' + source.creator_name}
              </span>
            </span>
            {selected ? (
              <Check aria-hidden="true" className="h-5 w-5 text-primary" />
            ) : (
              <Plus aria-hidden="true" className="h-5 w-5 text-muted-foreground" />
            )}
          </button>
        )
      })}
    </div>
  )
})

export function ArcEditorClient({ mode, arcId }: ArcEditorClientProps) {
  const router = useRouter()
  const { user, isAuthReady, refreshCredits } = useAuth()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const isEdit = mode === 'edit' && Boolean(arcId)

  const nameRef = React.useRef<HTMLInputElement>(null)
  const descRef = React.useRef<HTMLTextAreaElement>(null)

  const existingQuery = useQuery<PlaylistDetail, Error>({
    queryKey: ['arc-edit', arcId, user?.uid],
    queryFn: ({ signal }) =>
      getPlaylistDetail(arcId!, { nof_questions: 1 }, { auth: 'required', signal }),
    initialData: () =>
      arcId && user?.uid
        ? queryClient.getQueryData<PlaylistDetail>(['arc', arcId, user.uid])
        : undefined,
    initialDataUpdatedAt: () =>
      arcId && user?.uid
        ? queryClient.getQueryState(['arc', arcId, user.uid])?.dataUpdatedAt
        : undefined,
    enabled: isEdit && isAuthReady && Boolean(user),
    retry: false,
    gcTime: 0,
  })

  const [name, setName] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [isPublic, setIsPublic] = React.useState(false)
  const [formErrors, setFormErrors] = React.useState<ArcFormErrors>({})
  const [episodes, setEpisodes] = React.useState<SelectedEpisode[]>([])
  const [epError, setEpError] = React.useState<string | null>(null)
  const [initialPublic, setInitialPublic] = React.useState(false)
  const [hydratedUid, setHydratedUid] = React.useState<string | null>(null)
  const [archiveInput, setArchiveInput] = React.useState('')
  const [archiveQuery, setArchiveQuery] = React.useState('')
  const [urlInput, setUrlInput] = React.useState('')
  const [linkError, setLinkError] = React.useState<string | null>(null)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)
  const [addingUrl, setAddingUrl] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)

  React.useEffect(() => {
    const arc = existingQuery.data
    if (!isEdit || !arc || hydratedUid === arc.uid) return
    const pub = arc.is_public ?? false
    setName(arc.name || arc.title || '')
    setDescription(arc.description ?? '')
    setIsPublic(pub)
    setFormErrors({})
    setInitialPublic(pub)
    setEpisodes(
      arc.tracks.map((t) => ({
        source_type: t.source_type,
        source_id: t.source_id,
        title: t.title?.trim() || t.source?.title?.trim() || t.source_id,
        creator_name: t.creator_name?.trim() || t.source?.creator_name?.trim() || null,
      })),
    )
    setHydratedUid(arc.uid)
  }, [existingQuery.data, hydratedUid, isEdit])

  React.useEffect(() => {
    const t = setTimeout(() => setArchiveQuery(archiveInput.trim()), 280)
    return () => clearTimeout(t)
  }, [archiveInput])

  const searchQuery = useQuery<SourceShallow[], Error>({
    queryKey: ['arc-editor-sources', user?.uid, archiveQuery],
    queryFn: ({ signal }) => getSources({ q: archiveQuery || undefined, limit: 20 }, { signal }),
    enabled: isAuthReady && Boolean(user),
    staleTime: 30_000,
    retry: false,
  })

  const selectedKeys = React.useMemo(
    () => new Set(episodes.map((e) => epKey(e.source_type, e.source_id))),
    [episodes],
  )

  const parsedQuickUrl = React.useMemo(
    () => (urlInput.trim() ? parseMediaUrl(urlInput.trim()) : null),
    [urlInput],
  )

  const handleDescriptionChange = React.useCallback((next: string) => {
    setDescription(next)
    setFormErrors((prev) => (prev.description ? { ...prev, description: undefined } : prev))
  }, [])

  const toggleEpisode = React.useCallback((src: SourceShallow) => {
    const key = epKey(src.source_type, src.source_id)
    setEpError(null)
    setEpisodes((prev) =>
      prev.some((e) => epKey(e.source_type, e.source_id) === key)
        ? prev.filter((e) => epKey(e.source_type, e.source_id) !== key)
        : [
            ...prev,
            {
              source_type: src.source_type,
              source_id: src.source_id,
              title: src.title?.trim() || src.source_id,
              creator_name: src.creator_name?.trim() || null,
            },
          ],
    )
  }, [])

  const moveEpisode = React.useCallback((index: number, delta: -1 | 1) => {
    setEpisodes((prev) => {
      const target = index + delta
      if (target < 0 || target >= prev.length) return prev
      const next = [...prev]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }, [])

  const removeEpisode = React.useCallback((index: number) => {
    setEpisodes((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const handleAddUrl = async () => {
    const trimmed = urlInput.trim()
    if (!trimmed || addingUrl) return
    setLinkError(null)
    const parsed = parseMediaUrl(trimmed)
    if (!parsed) {
      setLinkError('Unsupported link. Enter a YouTube, X, Twitch, or Apple Podcasts link.')
      return
    }
    if (selectedKeys.has(epKey(parsed.sourceType, parsed.sourceId))) {
      setLinkError('This episode is already in the Arc.')
      return
    }
    setAddingUrl(true)
    setEpError(null)
    try {
      const created = await submitSourceUrl(parsed.normalizedUrl)
      void refreshCredits(true)
      void queryClient.invalidateQueries({ queryKey: ['library', user?.uid, 'submissions'] })
      const sType = created.source_type ?? parsed.sourceType
      const sId = created.source_id ?? parsed.sourceId
      setEpisodes((prev) =>
        prev.some((e) => epKey(e.source_type, e.source_id) === epKey(sType, sId))
          ? prev
          : [
              ...prev,
              {
                source_type: sType,
                source_id: sId,
                title: created.title?.trim() || parsed.sourceId,
                creator_name: created.creator_name?.trim() || null,
              },
            ],
      )
      setUrlInput('')
    } catch (err: unknown) {
      setLinkError('Could not add link. ' + (err instanceof Error ? err.message : 'Try again.'))
    } finally {
      setAddingUrl(false)
    }
  }

  const refreshLists = () => {
    void queryClient.invalidateQueries({ queryKey: ['explore-arcs'] })
    void queryClient.invalidateQueries({ queryKey: ['sidebar-arcs', user?.uid] })
    void queryClient.invalidateQueries({ queryKey: ['library', user?.uid, 'arcs'] })
  }

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (addingUrl || saving || deleting) return

    const errs = validateArc(name, description)
    if (errs.name || errs.description) {
      setFormErrors(errs)
      if (errs.name) nameRef.current?.focus()
      else if (errs.description) descRef.current?.focus()
      return
    }
    setFormErrors({})

    if (episodes.length === 0) {
      setEpError('Add at least one episode to this Arc.')
      return
    }

    setSaving(true)
    setEpError(null)
    const trimmedName = name.trim()
    const trimmedDesc = description.trim()
    const sources = episodes.map(({ source_type, source_id }) => ({ source_type, source_id }))
    try {
      if (isEdit && arcId) {
        await updatePlaylist(arcId, { name: trimmedName, description: trimmedDesc, sources })
        await queryClient.invalidateQueries({ queryKey: ['arc', arcId] })
        refreshLists()
        if (isPublic !== initialPublic) {
          await setPlaylistVisibility(arcId, isPublic)
          await queryClient.invalidateQueries({ queryKey: ['arc', arcId] })
          refreshLists()
        }
        toast({ title: 'Arc saved', variant: 'success' })
        router.push(`/arc/${encodeURIComponent(arcId)}`)
      } else {
        const res = await createPlaylist({
          name: trimmedName,
          description: trimmedDesc,
          is_public: isPublic,
          sources,
        })
        refreshLists()
        toast({ title: 'Arc created', variant: 'success' })
        router.push(`/arc/${encodeURIComponent(res.uid)}`)
      }
    } catch (err: unknown) {
      toast({
        title: isEdit ? 'Failed to save Arc' : 'Failed to create Arc',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!arcId || deleting) return
    setDeleteError(null)
    setDeleting(true)
    try {
      await deletePlaylist(arcId)
      queryClient.removeQueries({ queryKey: ['arc', arcId] })
      refreshLists()
      setDeleteOpen(false)
      toast({ title: 'Arc deleted', variant: 'success' })
      router.push('/myhub?tab=arcs')
    } catch (err: unknown) {
      setDeleteError('Failed to delete Arc. ' + (err instanceof Error ? err.message : 'Try again.'))
    } finally {
      setDeleting(false)
    }
  }

  const nextPath = isEdit && arcId ? `/arc/editArc/${arcId}` : '/arc/createArc'
  const backHref = isEdit && arcId ? `/arc/${encodeURIComponent(arcId)}` : '/explore?tab=arcs'

  if (!isAuthReady || (isEdit && existingQuery.isLoading)) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-72 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    )
  }
  if (!user) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <AuthorizationGate
          mode="auth-required"
          title={isEdit ? 'Sign in to edit this Arc' : 'Sign in to create an Arc'}
          nextPath={nextPath}
        />
      </div>
    )
  }
  if (isEdit && existingQuery.error) {
    const err = existingQuery.error
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        {err instanceof ApiError && err.isUnauthorized ? (
          <AuthorizationGate mode="forbidden" nextPath={nextPath} />
        ) : (
          <ServiceUnavailableState
            title="Could not load Arc for editing"
            detail={err.message}
            onRetry={() => void existingQuery.refetch()}
            isRetrying={existingQuery.isFetching}
          />
        )}
      </div>
    )
  }
  if (isEdit && existingQuery.data && existingQuery.data.user_id !== user.uid) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <AuthorizationGate
          mode="forbidden"
          title="Only the owner can edit this Arc"
          nextPath={nextPath}
        />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 pt-6 sm:px-6 sm:pt-10 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isEdit ? 'Back to Arc' : 'Back to Arcs'}
          </Link>
          <h1 className="font-serif text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            {isEdit ? 'Edit Arc' : 'Create Arc'}
          </h1>
        </div>
        {isEdit ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-destructive/40 text-destructive hover:bg-destructive hover:text-destructive-foreground"
            disabled={addingUrl || saving}
            onClick={() => {
              setDeleteError(null)
              setDeleteOpen(true)
            }}
          >
            <Trash2 className="h-4 w-4" />
            Delete Arc
          </Button>
        ) : null}
      </div>

      <form onSubmit={(e) => void handleFormSubmit(e)} className="space-y-6" noValidate>
        <fieldset
          disabled={saving || deleting}
          className="grid min-w-0 gap-8 border-t pt-6 xl:grid-cols-2 xl:gap-12"
        >
          <div className="min-w-0 space-y-6">
            <section className="space-y-4" aria-label="Details">
              <div className="space-y-2">
                <Label htmlFor="arc-name">Name</Label>
                <Input
                  ref={nameRef}
                  id="arc-name"
                  aria-invalid={Boolean(formErrors.name)}
                  aria-describedby={formErrors.name ? 'arc-name-error' : undefined}
                  placeholder="e.g. Lectures on Behavioral Biology"
                  maxLength={120}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    if (formErrors.name) setFormErrors((prev) => ({ ...prev, name: undefined }))
                  }}
                />
                {formErrors.name ? (
                  <p role="alert" id="arc-name-error" className="text-xs text-destructive">
                    {formErrors.name}
                  </p>
                ) : null}
              </div>

              <DescriptionField
                value={description}
                error={formErrors.description}
                inputRef={descRef}
                onChange={handleDescriptionChange}
              />

              <Separator />
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <Label htmlFor="arc-public-switch">Public Arc</Label>
                  <p className="text-xs text-muted-foreground">
                    {isPublic
                      ? 'Anyone can read this Arc and ask questions.'
                      : 'Only you can see this Arc.'}
                  </p>
                </div>
                <Switch
                  id="arc-public-switch"
                  checked={isPublic}
                  onCheckedChange={setIsPublic}
                />
              </div>
            </section>
            <section className="space-y-3 border-t pt-5">
              <h2 className="font-serif text-2xl font-semibold" aria-live="polite">
                Selected episodes ({episodes.length})
              </h2>
              <SelectedEpisodesList
                episodes={episodes}
                onMove={moveEpisode}
                onRemove={removeEpisode}
              />
            </section>
          </div>
          <section className="min-w-0 space-y-5 border-t pt-6 xl:border-l xl:border-t-0 xl:pl-10 xl:pt-0">
            <h2 className="font-serif text-2xl font-semibold">Add episodes</h2>
            <div className="space-y-2">
              <Label htmlFor="arc-url-submit">Add by URL</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="arc-url-submit"
                    disabled={addingUrl}
                    value={urlInput}
                    onChange={(e) => {
                      setUrlInput(e.target.value)
                      setLinkError(null)
                    }}
                    aria-invalid={Boolean(linkError)}
                    aria-describedby={linkError ? 'arc-link-error' : undefined}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        void handleAddUrl()
                      }
                    }}
                    placeholder="Paste a media link…"
                    className="pl-9"
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!urlInput.trim() || addingUrl}
                  onClick={() => void handleAddUrl()}
                  className="shrink-0"
                >
                  {addingUrl ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {addingUrl
                    ? 'Adding…'
                    : parsedQuickUrl
                      ? `Add ${parsedQuickUrl.platformName}`
                      : 'Add link'}
                </Button>
              </div>
              {linkError && (
                <p id="arc-link-error" role="alert" className="text-sm text-destructive">
                  {linkError}
                </p>
              )}
            </div>
            <Separator />
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="arc-archive-search">Search archive</Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="arc-archive-search"
                    value={archiveInput}
                    onChange={(e) => setArchiveInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        setArchiveQuery(archiveInput.trim())
                      }
                    }}
                    placeholder="Search episodes by title or creator…"
                    className="pl-9"
                  />
                </div>
              </div>
              {searchQuery.error ? (
                <ServiceUnavailableState
                  detail={searchQuery.error.message}
                  onRetry={() => void searchQuery.refetch()}
                  isRetrying={searchQuery.isFetching}
                />
              ) : searchQuery.isLoading ? (
                <Skeleton className="h-48 rounded-xl" />
              ) : searchQuery.data?.length ? (
                <ArchiveResultsList
                  sources={searchQuery.data}
                  selectedKeys={selectedKeys}
                  archiveQuery={archiveQuery}
                  onToggle={toggleEpisode}
                />
              ) : (
                <p role="status" className="py-6 text-center text-sm text-muted-foreground">
                  No episodes found.
                </p>
              )}
            </div>
          </section>
        </fieldset>

        <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 border-t bg-background py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {epError ? (
            <p role="alert" className="mr-auto text-sm font-medium text-destructive">
              {epError}
            </p>
          ) : (
            <span className="mr-auto text-xs font-medium text-muted-foreground">
              {episodes.length} selected
            </span>
          )}
          <Button asChild variant="outline">
            <Link
              href={backHref}
              aria-disabled={saving}
              onClick={(e) => {
                if (saving) e.preventDefault()
              }}
            >
              Cancel
            </Link>
          </Button>
          <Button type="submit" disabled={saving || addingUrl || deleting}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {saving ? (isEdit ? 'Saving…' : 'Creating…') : isEdit ? 'Save changes' : 'Create Arc'}
          </Button>
        </div>
      </form>

      <Dialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!deleting) setDeleteOpen(open)
        }}
      >
        <DialogContent className="w-[calc(100%-2rem)]" hideCloseButton={deleting}>
          <DialogHeader>
            <DialogTitle>Delete Arc</DialogTitle>
            <DialogDescription>
              This permanently removes the Arc. Episodes in the archive are not deleted.
            </DialogDescription>
          </DialogHeader>
          {deleteError && (
            <p role="alert" className="text-sm text-destructive">
              {deleteError}
            </p>
          )}
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={() => void handleDelete()}
            >
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {deleting ? 'Deleting…' : 'Delete Arc'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

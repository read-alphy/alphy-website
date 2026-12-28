'use client'

import Link from 'next/link'
import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Clock, Layers, Lock, Pencil, Search, Share2, Sparkles } from 'lucide-react'

import { AuthorizationGate } from '@/components/shared/AuthorizationGate'
import { Cover } from '@/components/shared/Cover'
import { ServiceUnavailableState } from '@/components/shared/ServiceUnavailableState'
import { type ResolvedCitationMeta, StreamingChatPanel } from '@/components/shared/StreamingChatPanel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { ApiError } from '@/lib/api/client'
import { askPlaylistQuestion, getPlaylistDetail, setPlaylistVisibility } from '@/lib/api/endpoints'
import { getArcThumbnail } from '@/lib/curated-arcs'
import { getSourceTypeMeta, getThumbnailUrl, isVideoSource } from '@/lib/media-url'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'
import { type AnswerSource, type PlaylistDetail, type PlaylistTrack } from '@/types/api'

export interface ArcDetailClientProps {
  arcId: string
  initialArc: PlaylistDetail | null
  ssrAuthRequired?: boolean
  ssrError?: string | null
}

const trackTitle = (t: PlaylistTrack) => t.title?.trim() || t.source?.title?.trim() || 'Untitled episode'
const trackCreator = (t: PlaylistTrack) =>
  t.creator_name?.trim() || t.source?.creator_name?.trim() || null
const trackMins = (t: PlaylistTrack) => {
  const m = t.source_mins ?? t.source?.source_mins
  return typeof m === 'number' && Number.isFinite(m) && m > 0 ? m : null
}

export function ArcDetailClient({
  arcId,
  initialArc,
  ssrAuthRequired = false,
  ssrError = null,
}: ArcDetailClientProps) {
  const { user, isAuthReady } = useAuth()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const arcQuery = useQuery<PlaylistDetail, Error>({
    queryKey: ['arc', arcId, user?.uid ?? 'anon'],
    queryFn: ({ signal }) =>
      getPlaylistDetail(
        arcId,
        { nof_questions: 24 },
        { auth: ssrAuthRequired ? 'required' : 'optional', signal },
      ),
    initialData: initialArc ?? undefined,
    // The owner can see private episodes that the public HTML cannot include.
    enabled:
      initialArc === null
        ? !ssrAuthRequired || (isAuthReady && Boolean(user))
        : Boolean(user && initialArc.user_id === user.uid),
    retry: false,
    staleTime: 30_000,
  })

  const arc = arcQuery.data ?? initialArc
  const [isPublic, setIsPublic] = React.useState(arc?.is_public ?? true)
  const [toggling, setToggling] = React.useState(false)
  const [episodeFilter, setEpisodeFilter] = React.useState('')

  React.useEffect(() => {
    if (arc && typeof arc.is_public === 'boolean') setIsPublic(arc.is_public)
  }, [arc])

  const trackLookup = React.useMemo(() => {
    const map = new Map<string, PlaylistTrack>()
    for (const track of arc?.tracks ?? []) map.set(`${track.source_type}:${track.source_id}`, track)
    return map
  }, [arc])

  const indexedTracks = React.useMemo(
    () =>
      (arc?.tracks ?? []).map((track) => ({
        track,
        searchText: `${trackTitle(track)} ${trackCreator(track) ?? ''}`.toLowerCase(),
      })),
    [arc],
  )

  const totalMinutes = React.useMemo(
    () => Math.round((arc?.tracks ?? []).reduce((sum, t) => sum + (trackMins(t) ?? 0), 0)),
    [arc],
  )

  const filteredTracks = React.useMemo(() => {
    const needle = episodeFilter.trim().toLowerCase()
    if (!needle) return indexedTracks.map((entry) => entry.track)
    return indexedTracks
      .filter((entry) => entry.searchText.includes(needle))
      .map((entry) => entry.track)
  }, [indexedTracks, episodeFilter])

  const payloadExtra = React.useMemo(() => ({ arc_id: arc?.uid ?? arcId }), [arc?.uid, arcId])
  const restFallback = React.useCallback(
    (q: string) => askPlaylistQuestion(arc?.uid ?? arcId, q),
    [arc?.uid, arcId],
  )
  const resolveSource = React.useCallback(
    (src: AnswerSource): ResolvedCitationMeta => {
      const t =
        src.source_type && src.source_id
          ? trackLookup.get(`${src.source_type}:${src.source_id}`)
          : undefined
      return {
        sourceType: t?.source_type,
        sourceId: t?.source_id,
        title: t ? trackTitle(t) : null,
        creator: t ? trackCreator(t) : null,
      }
    },
    [trackLookup],
  )

  if (!arc) {
    if ((ssrAuthRequired && !isAuthReady) || arcQuery.isLoading) {
      return (
        <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
          <Skeleton className="h-44 w-full rounded-2xl" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_310px] xl:grid-cols-[minmax(0,1fr)_370px]">
            <Skeleton className="h-96 w-full rounded-xl" />
            <Skeleton className="h-96 w-full rounded-xl" />
          </div>
        </div>
      )
    }
    const err = arcQuery.error
    const needsAuth =
      (ssrAuthRequired && isAuthReady && !user) || (err instanceof ApiError && err.isUnauthorized)
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        {needsAuth ? (
          <AuthorizationGate
            mode={
              err instanceof ApiError && (err.status === 403 || user) ? 'forbidden' : 'auth-required'
            }
            title={ssrAuthRequired && !user ? 'Sign in to view this private Arc' : undefined}
            nextPath={`/arc/${arcId}`}
          />
        ) : (
          <ServiceUnavailableState
            title="Could not load this Arc"
            detail={err?.message ?? ssrError}
            onRetry={() => void arcQuery.refetch()}
            isRetrying={arcQuery.isFetching}
          />
        )}
      </div>
    )
  }

  const arcTitle = arc.name || arc.title || 'Untitled Arc'
  const arcThumb = getArcThumbnail(arc)
  const isOwner = Boolean(user && arc.user_id && user.uid === arc.user_id)

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/arc/${encodeURIComponent(arc.uid)}`)
      toast({ title: 'Arc link copied', variant: 'success' })
    } catch {
      toast({ title: 'Could not copy link', variant: 'destructive' })
    }
  }

  const handleVisibility = async (next: boolean) => {
    if (toggling) return
    const prev = isPublic
    setIsPublic(next)
    setToggling(true)
    try {
      await setPlaylistVisibility(arc.uid, next)
      queryClient.setQueryData<PlaylistDetail>(['arc', arcId, user?.uid ?? 'anon'], (o) =>
        o ? { ...o, is_public: next } : o,
      )
      void queryClient.invalidateQueries({ queryKey: ['explore-arcs'] })
      void queryClient.invalidateQueries({ queryKey: ['library', user?.uid, 'arcs'] })
      void queryClient.invalidateQueries({ queryKey: ['sidebar-arcs', user?.uid] })
      toast({ title: next ? 'Arc is now public' : 'Arc is now private', variant: 'success' })
    } catch (err: unknown) {
      setIsPublic(prev)
      toast({
        title: 'Failed to update visibility',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      })
    } finally {
      setToggling(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <section className="border-b pb-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
          <div className="relative aspect-[2.5] w-full shrink-0 overflow-hidden rounded-xl border border-border/70 bg-muted sm:aspect-[4/3] sm:w-44 xl:w-64">
            <Cover
              src={arcThumb}
              seed={arc.uid || arcTitle}
              priority
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="mr-2 inline-flex items-center gap-1.5 font-medium text-primary">
                <Layers className="h-4 w-4" aria-hidden="true" />
                Collection (Arc)
              </span>
              <span>
                {arc.tracks.length} {arc.tracks.length === 1 ? 'episode' : 'episodes'}
              </span>
              {totalMinutes > 0 ? (
                <span className="ml-2 inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {totalMinutes} min
                </span>
              ) : null}
              {!isPublic ? (
                <Badge variant="outline" className="gap-1 text-xs">
                  <Lock className="h-3 w-3" />
                  Private
                </Badge>
              ) : null}
            </div>
            <h1 className="font-serif text-4xl font-semibold tracking-tight text-foreground [overflow-wrap:anywhere] xl:text-5xl">
              {arcTitle}
            </h1>
            <p className="text-xs font-medium text-muted-foreground">
              Shared research collection — ask questions across every included recording with
              timestamped citations.
            </p>
            {arc.description?.trim() ? (
              <p className="max-w-[68ch] whitespace-pre-line text-sm leading-relaxed [overflow-wrap:anywhere] text-muted-foreground sm:text-base">
                {arc.description.trim()}
              </p>
            ) : null}
            <div className="mt-1 flex flex-wrap items-center gap-2 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={() => void handleShare()}>
                <Share2 className="h-3.5 w-3.5" />
                Share
              </Button>
              {isPublic ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={`/embed/arc/${encodeURIComponent(arc.uid)}?mode=brief`} target="_blank">
                    White-label brief
                  </Link>
                </Button>
              ) : null}
              {isOwner ? (
                <>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/arc/editArc/${encodeURIComponent(arc.uid)}`}>
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Link>
                  </Button>
                  <div className="flex items-center gap-2 px-1 py-1.5">
                    <Switch
                      id="arc-visibility-switch"
                      checked={isPublic}
                      onCheckedChange={(c) => void handleVisibility(c)}
                      disabled={toggling || arcQuery.isFetching}
                    />
                    <Label
                      htmlFor="arc-visibility-switch"
                      className="cursor-pointer text-xs font-medium"
                    >
                      Public
                    </Label>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_310px] xl:grid-cols-[minmax(0,1fr)_370px]">
        <section className="min-w-0" aria-labelledby="arc-qa-heading">
          <StreamingChatPanel
            key={arc.uid}
            headingId="arc-qa-heading"
            title={
              <>
                <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
                Ask this Arc
              </>
            }
            placeholder="Ask about these episodes…"
            submitLabel="Ask Arc"
            emptyState="Each citation links to a moment in an episode."
            payloadExtra={payloadExtra}
            restFallback={restFallback}
            suggestedQuestions={arc.questions}
            resolveSource={resolveSource}
          />
        </section>

        <aside className="min-w-0" aria-labelledby="included-episodes-heading">
          <Card className="border-0 bg-transparent shadow-none">
            <CardHeader className="space-y-3 p-0 pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle id="included-episodes-heading" className="font-serif text-2xl">
                  Episodes
                </CardTitle>
                <span className="font-mono text-xs text-muted-foreground">
                  {episodeFilter.trim()
                    ? `${filteredTracks.length}/${arc.tracks.length}`
                    : arc.tracks.length}
                </span>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={episodeFilter}
                  onChange={(e) => setEpisodeFilter(e.target.value)}
                  placeholder="Filter episodes…"
                  aria-label="Filter included episodes"
                  className="pl-8"
                />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="max-h-[65dvh] overflow-y-auto">
                <div className="divide-y divide-border">
                  {filteredTracks.length > 0 ? (
                    filteredTracks.map((track) => {
                      const meta = getSourceTypeMeta(track.source_type)
                      const title = trackTitle(track)
                      const creator = trackCreator(track)
                      const mins = trackMins(track)
                      const isVideo = isVideoSource(track.source_type)
                      const explicitThumb =
                        track.thumbnail?.trim() || track.source?.thumbnail?.trim() || null
                      const trackThumbSrc = isVideo
                        ? explicitThumb ||
                          (track.source_type === 'yt'
                            ? getThumbnailUrl('yt', track.source_id, null)
                            : null)
                        : explicitThumb
                      return (
                        <Link
                          key={`${track.source_type}:${track.source_id}`}
                          href={`/${encodeURIComponent(track.source_type)}/${encodeURIComponent(track.source_id)}`}
                          prefetch={false}
                          className="group flex items-start gap-3 rounded-lg py-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                        >
                          <div
                            className={cn(
                              'relative shrink-0 overflow-hidden border border-border/70 bg-muted',
                              isVideo ? 'aspect-video w-20 rounded-md' : 'size-12 rounded-lg',
                            )}
                          >
                            <Cover
                              src={trackThumbSrc}
                              seed={track.source_id}
                              className="size-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="line-clamp-2 text-sm font-medium leading-snug text-foreground group-hover:text-primary">
                              {title}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                              <span
                                className={cn(
                                  'rounded border px-1.5 py-0.5 font-medium',
                                  meta.badgeClass,
                                  track.source_type === 'up' &&
                                    'text-emerald-800 dark:text-emerald-300',
                                )}
                              >
                                {meta.shortLabel}
                              </span>
                              {creator ? <span className="truncate">{creator}</span> : null}
                              {mins !== null ? (
                                <span className="font-mono">{Math.max(1, Math.round(mins))} min</span>
                              ) : null}
                            </div>
                          </div>
                        </Link>
                      )
                    })
                  ) : (
                    <div className="px-4 py-8 text-center text-sm text-muted-foreground [overflow-wrap:anywhere]">
                      {episodeFilter ? 'No matching episodes.' : 'This Arc has no episodes.'}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  )
}

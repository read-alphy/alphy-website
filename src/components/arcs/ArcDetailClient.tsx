'use client'

import Link from 'next/link'
import * as React from 'react'
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Pencil, Search, Share2 } from 'lucide-react'

import { AuthorizationGate } from '@/components/shared/AuthorizationGate'
import { Cover } from '@/components/shared/Cover'
import { IntentLink } from '@/components/shared/IntentLink'
import { ServiceUnavailableState } from '@/components/shared/ServiceUnavailableState'
import { type ResolvedCitationMeta, StreamingChatPanel } from '@/components/shared/StreamingChatPanel'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { ApiError } from '@/lib/api/client'
import {
  askPlaylistQuestion,
  getPlaylistDetail,
  getPlaylistTracks,
  setPlaylistVisibility,
} from '@/lib/api/endpoints'
import { getArcThumbnail } from '@/lib/curated-arcs'
import { PlatformIcon } from '@/components/shared/PlatformIcon'
import { getSourceTypeMeta, getThumbnailUrl, isVideoSource } from '@/lib/media-url'
import { cn } from '@/lib/utils'
import { useAuthSession } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'
import {
  type AnswerSource,
  type PlaylistDetail,
  type PlaylistTrack,
  type PlaylistTracksPage,
} from '@/types/api'

const ARC_TRACKS_PAGE_SIZE = 50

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

const ArcEpisodesPanel = React.memo(function ArcEpisodesPanel({
  arcId,
  tracks,
  totalCount,
  uid,
}: {
  arcId: string
  tracks: PlaylistTrack[]
  totalCount: number
  uid?: string
}) {
  const [episodeFilter, setEpisodeFilter] = React.useState('')
  const deferredFilter = React.useDeferredValue(episodeFilter)
  const trimmedFilter = deferredFilter.trim()
  const isPaginated = tracks.length >= ARC_TRACKS_PAGE_SIZE && totalCount > tracks.length
  const useServerSearch = isPaginated && trimmedFilter.length > 0

  const extraPages = useInfiniteQuery<PlaylistTracksPage, Error>({
    queryKey: ['arc-tracks', arcId, uid ?? 'anon', tracks.length],
    enabled: false,
    initialPageParam: tracks.length,
    queryFn: ({ pageParam, signal }) =>
      getPlaylistTracks(
        arcId,
        { limit: ARC_TRACKS_PAGE_SIZE, offset: pageParam as number },
        { signal },
      ),
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage.has_more) return undefined
      const loaded = tracks.length + allPages.reduce((sum, p) => sum + p.tracks.length, 0)
      return loaded < lastPage.total ? loaded : undefined
    },
    staleTime: 60_000,
    retry: false,
  })

  const searchQuery = useQuery<PlaylistTracksPage, Error>({
    queryKey: ['arc-tracks-search', arcId, uid ?? 'anon', trimmedFilter],
    enabled: useServerSearch,
    queryFn: ({ signal }) =>
      getPlaylistTracks(
        arcId,
        { limit: ARC_TRACKS_PAGE_SIZE, offset: 0, q: trimmedFilter },
        { signal },
      ),
    placeholderData: (prev) => prev,
    staleTime: 60_000,
    retry: false,
  })

  const loadedTracks = React.useMemo(() => {
    const extras = extraPages.data?.pages.flatMap((p) => p.tracks) ?? []
    if (extras.length === 0) return tracks
    const seen = new Set(tracks.map((t) => `${t.source_type}:${t.source_id}`))
    const merged = [...tracks]
    for (const item of extras) {
      const k = `${item.source_type}:${item.source_id}`
      if (!seen.has(k)) {
        seen.add(k)
        merged.push(item)
      }
    }
    return merged
  }, [tracks, extraPages.data])

  const hasMoreTracks = React.useMemo(() => {
    if (!isPaginated) return false
    const pages = extraPages.data?.pages
    if (!pages?.length) return loadedTracks.length < totalCount
    return pages[pages.length - 1].has_more && loadedTracks.length < totalCount
  }, [extraPages.data, isPaginated, loadedTracks.length, totalCount])

  const indexedTracks = React.useMemo(
    () =>
      loadedTracks.map((track) => ({
        track,
        searchText: `${trackTitle(track)} ${trackCreator(track) ?? ''}`.toLowerCase(),
      })),
    [loadedTracks],
  )

  const filteredTracks = React.useMemo(() => {
    if (useServerSearch) {
      if (searchQuery.data && !searchQuery.isError) return searchQuery.data.tracks
      const needle = trimmedFilter.toLowerCase()
      return indexedTracks
        .filter((entry) => entry.searchText.includes(needle))
        .map((entry) => entry.track)
    }
    const needle = trimmedFilter.toLowerCase()
    if (!needle) return loadedTracks
    return indexedTracks
      .filter((entry) => entry.searchText.includes(needle))
      .map((entry) => entry.track)
  }, [indexedTracks, loadedTracks, searchQuery.data, searchQuery.isError, trimmedFilter, useServerSearch])

  const displayedCountLabel = trimmedFilter
    ? `${useServerSearch && searchQuery.data ? searchQuery.data.total : filteredTracks.length}/${totalCount}`
    : totalCount

  return (
    <aside className="min-w-0" aria-labelledby="included-episodes-heading">
      <Card className="border-0 bg-transparent shadow-none">
        <CardHeader className="space-y-3 p-0 pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle id="included-episodes-heading" className="text-2xl">
              Episodes
            </CardTitle>
            <span className="text-sm tabular-nums text-muted-foreground">
              {displayedCountLabel}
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
                  const episodeHref = `/${encodeURIComponent(track.source_type)}/${encodeURIComponent(track.source_id)}`
                  return (
                    <IntentLink
                      key={`${track.source_type}:${track.source_id}`}
                      href={episodeHref}
                      className="group flex items-start gap-3 rounded-lg py-4 transition-colors [content-visibility:auto] [contain-intrinsic-size:auto_76px] hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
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
                        <p className="line-clamp-2 text-sm leading-snug text-foreground group-hover:text-primary">
                          {title}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted-foreground">
                          <PlatformIcon type={track.source_type} className="size-3.5" />
                          <span>{meta.shortLabel}</span>
                          {creator ? <span className="truncate">{creator}</span> : null}
                          {mins !== null ? (
                            <span>{Math.max(1, Math.round(mins))} min</span>
                          ) : null}
                        </div>
                      </div>
                    </IntentLink>
                  )
                })
              ) : useServerSearch && searchQuery.isFetching ? (
                <div className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Searching episodes…
                </div>
              ) : (
                <div className="px-4 py-8 text-center text-sm text-muted-foreground [overflow-wrap:anywhere]">
                  {episodeFilter ? 'No matching episodes.' : 'This Arc has no episodes.'}
                </div>
              )}
            </div>
            {!trimmedFilter && hasMoreTracks && (
              <div className="pt-3 text-center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={extraPages.isFetching}
                  onClick={() =>
                    void (extraPages.data ? extraPages.fetchNextPage() : extraPages.refetch())
                  }
                >
                  {extraPages.isFetching && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {extraPages.isFetching
                    ? 'Loading…'
                    : `Load more (${loadedTracks.length}/${totalCount})`}
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </aside>
  )
})

export function ArcDetailClient({
  arcId,
  initialArc,
  ssrAuthRequired = false,
  ssrError = null,
}: ArcDetailClientProps) {
  const { user, isAuthReady } = useAuthSession()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const arcQuery = useQuery<PlaylistDetail, Error>({
    queryKey: ['arc', arcId, user?.uid ?? 'anon'],
    queryFn: ({ signal }) =>
      getPlaylistDetail(
        arcId,
        { nof_questions: 24, tracks_limit: ARC_TRACKS_PAGE_SIZE },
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

  React.useEffect(() => {
    if (arc && typeof arc.is_public === 'boolean') setIsPublic(arc.is_public)
  }, [arc])

  const trackLookup = React.useMemo(() => {
    const map = new Map<string, PlaylistTrack>()
    for (const track of arc?.tracks ?? []) map.set(`${track.source_type}:${track.source_id}`, track)
    return map
  }, [arc])

  const totalMinutes = React.useMemo(
    () => Math.round((arc?.tracks ?? []).reduce((sum, t) => sum + (trackMins(t) ?? 0), 0)),
    [arc],
  )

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
          <Skeleton className="h-44 w-full rounded-xl" />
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
  const totalTrackCount = Math.max(arc.tracks_count ?? 0, arc.tracks.length)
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
    <div className="page space-y-12 pb-20 pt-10 sm:pb-32 sm:pt-16">
      <section className="grid gap-9 lg:grid-cols-[8fr_4fr] lg:gap-16">
          <div className="flex min-w-0 flex-col gap-5 lg:order-first">
            <h1 className="text-[2.625rem] leading-none [overflow-wrap:anywhere] sm:text-5xl sm:leading-none xl:text-[4rem]">
              {arcTitle}
            </h1>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-muted-foreground">
              <span>Arc</span>
              <span>
                {totalTrackCount.toLocaleString('en-US')}{' '}
                {totalTrackCount === 1 ? 'episode' : 'episodes'}
              </span>
              {totalMinutes > 0 ? <span>{totalMinutes} min</span> : null}
              {!isPublic ? <span>Private</span> : null}
            </div>
            {arc.description?.trim() ? (
              <p className="max-w-[68ch] whitespace-pre-line text-lg leading-6 [overflow-wrap:anywhere]">
                {arc.description.trim()}
              </p>
            ) : null}
            <div className="mt-1 flex flex-wrap items-center gap-2 pt-1">
              <Button type="button" variant="secondary" size="sm" onClick={() => void handleShare()}>
                <Share2 className="h-3.5 w-3.5" />
                Share
              </Button>
              {isOwner && isPublic ? (
                <Button asChild variant="secondary" size="sm">
                  <Link href={`/embed/arc/${encodeURIComponent(arc.uid)}?mode=brief`} target="_blank">
                    White-label brief
                  </Link>
                </Button>
              ) : null}
              {isOwner ? (
                <>
                  <Button asChild variant="secondary" size="sm">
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
                      className="cursor-pointer text-sm"
                    >
                      Public
                    </Label>
                  </div>
                </>
              ) : null}
            </div>
          </div>
          <Cover
            src={arcThumb}
            seed={arc.uid || arcTitle}
            priority
            className="order-first aspect-[2/1] w-full rounded-xl object-cover lg:order-last lg:aspect-video"
          />
      </section>

      <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[minmax(0,8fr)_minmax(19rem,4fr)] lg:gap-16">
        <section className="min-w-0" aria-labelledby="arc-qa-heading">
          <StreamingChatPanel
            key={arc.uid}
            headingId="arc-qa-heading"
            title={
              <>
                Ask this Arc. <span className="soft">Answers link to the moment.</span>
              </>
            }
            placeholder="Ask about these episodes…"
            submitLabel="Ask Arc"
            emptyState="Ask about one episode or compare all of them."
            payloadExtra={payloadExtra}
            restFallback={restFallback}
            suggestedQuestions={arc.questions}
            resolveSource={resolveSource}
          />
        </section>

        <ArcEpisodesPanel
          arcId={arc.uid}
          tracks={arc.tracks}
          totalCount={totalTrackCount}
          uid={user?.uid}
        />
      </div>
    </div>
  )
}

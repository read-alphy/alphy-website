'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import {
  Bookmark,
  FolderPlus,
  Layers,
  Loader2,
  MessageSquareText,
  Mic,
  Plus,
  Search,
  Send,
} from 'lucide-react'

import { ArcCard } from '@/components/shared/ArcCard'
import { AuthorizationGate } from '@/components/shared/AuthorizationGate'
import { ServiceUnavailableState } from '@/components/shared/ServiceUnavailableState'
import { SourceCard } from '@/components/shared/SourceCard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { askMyLibraryQuestion, getPlaylists, getSources } from '@/lib/api/endpoints'
import { useAuth } from '@/providers/auth-provider'
import { type PlaylistShallow, type SourceShallow } from '@/types/api'

const LazyStreamingChatPanel = dynamic(
  () => import('@/components/shared/StreamingChatPanel').then((m) => m.StreamingChatPanel),
  {
    ssr: false,
    loading: () => <Skeleton className="h-96 w-full rounded-xl" />,
  },
)

const PAGE_SIZE = 24
const TABS = {
  submissions: {
    icon: Send,
    label: 'Submissions',
    filter: 'submits',
    title: 'No submissions yet',
    desc: 'Add a link to a video or a podcast.',
    href: '/submit',
    cta: 'Submit a link',
  },
  uploads: {
    icon: Mic,
    label: 'Uploads',
    filter: 'uploads',
    title: 'No audio uploads yet',
    desc: 'Upload a private recording to get a transcript.',
    href: '/submit',
    cta: 'Upload audio',
  },
  bookmarks: {
    icon: Bookmark,
    label: 'Bookmarks',
    filter: 'bookmarks',
    title: 'No bookmarks yet',
    desc: 'Use the bookmark button on a source to save it here.',
    href: '/explore',
    cta: 'Explore archive',
  },
  arcs: {
    icon: Layers,
    label: 'Arcs',
    title: 'No Arcs yet',
    desc: 'Group episodes to ask questions about them together.',
    href: '/arc/createArc',
    cta: 'Create an Arc',
  },
  ask: { icon: MessageSquareText, label: 'Ask Library' },
} as const
type HubTab = keyof typeof TABS
type LibraryTab = Exclude<HubTab, 'ask'>
const shortLabels: Record<HubTab, string> = {
  submissions: 'Links',
  uploads: 'Uploads',
  bookmarks: 'Saved',
  arcs: 'Arcs',
  ask: 'Ask',
}
const tabNames = Object.keys(TABS) as HubTab[]

async function fetchLibraryPage(
  tab: LibraryTab,
  offset: number,
  signal?: AbortSignal,
): Promise<Array<SourceShallow | PlaylistShallow>> {
  const meta = TABS[tab]
  const params = { limit: PAGE_SIZE, offset }
  return 'filter' in meta
    ? getSources({ ...params, only_my: meta.filter }, { signal })
    : getPlaylists({ ...params, only_my: true }, { signal })
}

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
    <LazyStreamingChatPanel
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

function LibraryItems({ tab, uid }: { tab: LibraryTab; uid: string }) {
  const [filter, setFilter] = useState('')
  const meta = TABS[tab]
  const query = useInfiniteQuery({
    queryKey: ['library', uid, tab],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => fetchLibraryPage(tab, pageParam, signal),
    getNextPageParam: (page, _, offset) =>
      page.length === PAGE_SIZE ? offset + page.length : undefined,
    retry: false,
    staleTime: 30_000,
  })

  const items = useMemo(() => query.data?.pages.flat() ?? [], [query.data])
  const needle = filter.trim().toLowerCase()
  const matches = useMemo(() => {
    if (!needle) return items
    return items.filter((item) => {
      const text =
        'source_id' in item
          ? `${item.title ?? ''} ${item.creator_name ?? ''}`
          : `${item.name || item.title || ''} ${item.description ?? ''}`
      return text.toLowerCase().includes(needle)
    })
  }, [items, needle])

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className={
          tab === 'arcs'
            ? 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3'
            : 'grid gap-4 sm:gap-5 lg:grid-cols-2'
        }
      >
        {Array.from({ length: tab === 'arcs' ? 3 : 4 }, (_, i) => (
          <Skeleton key={i} className={tab === 'arcs' ? 'h-56 rounded-xl' : 'h-40 rounded-2xl'} />
        ))}
      </div>
    )
  }

  if (!query.data) {
    return (
      <ServiceUnavailableState
        title="Could not load library items"
        detail={query.error?.message}
        onRetry={() => void query.refetch()}
        isRetrying={query.isFetching}
      />
    )
  }

  if (!items.length) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <meta.icon className="mb-2 h-7 w-7 text-muted-foreground" aria-hidden="true" />
        <h2 className="font-serif text-2xl font-semibold">{meta.title}</h2>
        <p className="text-sm text-muted-foreground">{meta.desc}</p>
        <Button asChild variant="outline" className="mt-1">
          <Link href={meta.href}>{meta.cta}</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="relative w-full max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={
              query.hasNextPage ? 'Filter loaded items…' : 'Filter ' + meta.label.toLowerCase() + '…'
            }
            className="pl-9"
            aria-label="Filter items in current tab"
          />
        </div>
        <span role="status" className="shrink-0 text-sm tabular-nums text-muted-foreground">
          {needle ? matches.length + ' of ' : ''}
          {items.length}
          {query.hasNextPage ? '+' : ''} {items.length === 1 ? 'item' : 'items'}
        </span>
      </div>
      {matches.length ? (
        <div
          className={
            tab === 'arcs'
              ? 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3'
              : 'grid gap-4 sm:gap-5 lg:grid-cols-2'
          }
        >
          {matches.map((item) =>
            'source_id' in item ? (
              <SourceCard
                key={item.source_type + ':' + item.source_id}
                source={item}
                highlightQuery={filter.trim() || undefined}
              />
            ) : (
              <ArcCard key={item.uid} arc={item} />
            ),
          )}
        </div>
      ) : (
        <div className="space-y-3 py-10 text-center text-sm text-muted-foreground">
          <p>No matching items.</p>
          <Button variant="outline" onClick={() => setFilter('')}>
            Clear filter
          </Button>
        </div>
      )}
      {query.error && (
        <p role="alert" className="text-center text-sm text-destructive">
          {query.error.message}
        </p>
      )}
      {query.hasNextPage && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={() => void query.fetchNextPage()}
            disabled={query.isFetching}
          >
            {query.isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin" />}Load more
          </Button>
        </div>
      )}
    </div>
  )
}

export function MyHubClient() {
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const { user, isAuthReady } = useAuth()
  const activeTab = tabNames.find((name) => name === searchParams.get('tab')) ?? 'submissions'
  const [askMountedUid, setAskMountedUid] = useState<string | null>(null)

  useEffect(() => {
    if (user && activeTab === 'ask') {
      setAskMountedUid(user.uid)
    }
  }, [user, activeTab])

  const askMounted = Boolean(user && (activeTab === 'ask' || askMountedUid === user.uid))

  const setTab = (next: string) => {
    const p = new URLSearchParams(window.location.search)
    p.set('tab', next)
    const url = '/myhub?' + p.toString()
    if (url === window.location.pathname + window.location.search) return
    window.history.pushState(null, '', url)
  }

  const prefetchTab = useCallback(
    (tab: LibraryTab) => {
      if (!user) return
      void queryClient.prefetchInfiniteQuery({
        queryKey: ['library', user.uid, tab],
        initialPageParam: 0,
        queryFn: ({ pageParam, signal }) => fetchLibraryPage(tab, pageParam, signal),
        getNextPageParam: (page, _, offset) =>
          page.length === PAGE_SIZE ? offset + page.length : undefined,
        staleTime: 30_000,
      })
    },
    [queryClient, user],
  )

  if (!isAuthReady) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-10 w-full max-w-lg" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
        <AuthorizationGate
          mode="auth-required"
          nextPath={activeTab !== 'submissions' ? `/myhub?tab=${activeTab}` : '/myhub'}
          title="Sign in to open My Library"
          description="View your submissions, private uploads, bookmarks, and Arcs."
        />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 sm:space-y-7 sm:px-6 sm:py-10 lg:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">My Library</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild>
            <Link href="/submit">
              <Plus className="h-4 w-4" />
              Submit media
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/arc/createArc">
              <FolderPlus className="h-4 w-4" />
              New Arc
            </Link>
          </Button>
        </div>
      </header>

      <Tabs key={user.uid} value={activeTab} onValueChange={setTab} className="space-y-6">
        <TabsList
          aria-label="Library sections"
          className="grid h-auto w-full grid-cols-5 rounded-none border-b bg-transparent p-0 sm:flex sm:justify-start sm:gap-5 lg:gap-7"
        >
          {tabNames.map((tab) => {
            const { icon: Icon, label } = TABS[tab]
            const onPrefetch = tab === 'ask' ? undefined : () => prefetchTab(tab)
            return (
              <TabsTrigger
                key={tab}
                value={tab}
                onPointerEnter={onPrefetch}
                onFocus={onPrefetch}
                className="flex-col gap-1.5 rounded-none border-b-2 border-transparent px-0.5 py-3.5 text-xs transition-colors hover:text-foreground focus-visible:ring-inset focus-visible:ring-offset-0 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none sm:flex-row sm:text-sm"
              >
                <Icon aria-hidden="true" className="h-4 w-4" />
                <span className="sm:hidden">{shortLabels[tab]}</span>
                <span className="hidden sm:inline">{label}</span>
              </TabsTrigger>
            )
          })}
        </TabsList>
        {tabNames.map((tab) =>
          tab === 'ask' ? (
            <TabsContent key={tab} value={tab} forceMount className="data-[state=inactive]:hidden">
              {askMounted ? <AskLibraryPanel /> : null}
            </TabsContent>
          ) : (
            <TabsContent key={tab} value={tab}>
              <LibraryItems tab={tab} uid={user.uid} />
            </TabsContent>
          ),
        )}
      </Tabs>
    </div>
  )
}

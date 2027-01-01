'use client'

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import {
  Bookmark,
  FolderPlus,
  History,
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
import { askMyLibraryQuestion, getPlaylists, getSandboxHistory, getSources } from '@/lib/api/endpoints'
import { useAuthSession } from '@/providers/auth-provider'
import { type PlaylistShallow, type SourceShallow } from '@/types/api'

const loadStreamingChatPanel = () =>
  import('@/components/shared/StreamingChatPanel').then((m) => m.StreamingChatPanel)

const LazyStreamingChatPanel = dynamic(loadStreamingChatPanel, {
  ssr: false,
  loading: () => <Skeleton className="h-96 w-full rounded-xl" />,
})

const loadHistoryClient = () =>
  import('@/components/history/HistoryClient').then((m) => m.HistoryClient)

const LazyHistoryClient = dynamic(loadHistoryClient, {
  ssr: false,
  loading: () => (
    <div className="max-w-4xl space-y-3">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-36 w-full rounded-xl" />
      ))}
    </div>
  ),
})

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
  history: { icon: History, label: 'Studio History' },
} as const
type HubTab = keyof typeof TABS
type LibraryTab = Exclude<HubTab, 'ask' | 'history'>
const shortLabels: Record<HubTab, string> = {
  submissions: 'Links',
  uploads: 'Uploads',
  bookmarks: 'Saved',
  arcs: 'Arcs',
  ask: 'Ask',
  history: 'Studio',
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
          Ask your library. <span className="soft">Answers link to the moment.</span>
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
            className="cursor-pointer text-sm text-muted-foreground"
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
  const deferredFilter = useDeferredValue(filter)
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
  const needle = deferredFilter.trim().toLowerCase()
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
            ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
            : 'rows'
        }
      >
        {Array.from({ length: tab === 'arcs' ? 3 : 4 }, (_, i) => (
          <Skeleton key={i} className={tab === 'arcs' ? 'h-56 rounded-xl' : 'my-4 h-7 rounded-md'} />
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
        <h2 className="h-sec">{meta.title}</h2>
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
              ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
              : 'rows'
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
  const { user, isAuthReady } = useAuthSession()
  const pathname = usePathname()
  // Studio History keeps its own address. Both routes render this page.
  const activeTab: HubTab =
    pathname === '/history'
      ? 'history'
      : (tabNames.find((name) => name === searchParams.get('tab')) ?? 'submissions')
  const [askMountedUid, setAskMountedUid] = useState<string | null>(null)

  useEffect(() => {
    if (user && activeTab === 'ask') {
      setAskMountedUid(user.uid)
    }
  }, [user, activeTab])

  const askMounted = Boolean(user && (activeTab === 'ask' || askMountedUid === user.uid))

  const setTab = (next: string) => {
    const url = next === 'history' ? '/history' : '/myhub?tab=' + next
    if (url === window.location.pathname + window.location.search) return
    window.history.pushState(null, '', url)
  }

  const prefetchTab = useCallback(
    (tab: HubTab) => {
      if (!user) return
      if (tab === 'ask') {
        void loadStreamingChatPanel()
        return
      }
      if (tab === 'history') {
        void loadHistoryClient()
        void queryClient.prefetchInfiniteQuery({
          queryKey: ['studio-history', user.uid],
          initialPageParam: 0,
          queryFn: ({ pageParam }) => getSandboxHistory({ limit: 20, offset: pageParam }),
          getNextPageParam: (page, _, offset) => (page.length === 20 ? offset + page.length : undefined),
          staleTime: 60_000,
        })
        return
      }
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
      <div className="page space-y-6 py-10">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-10 w-full max-w-lg" />
      </div>
    )
  }

  if (!user && activeTab === 'history') {
    return (
      <div className="page py-12 sm:py-20">
        <AuthorizationGate
          mode="auth-required"
          nextPath="/history"
          title="Sign in to view Studio History"
          description="Your generated threads, briefs, newsletters, and custom prompts appear here."
        />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="page py-12 sm:py-20">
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
    <div className="page space-y-8 pb-20 pt-10 sm:pb-32 sm:pt-16">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="h-page">My Library</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild>
            <Link href="/submit">
              <Plus className="h-4 w-4" />
              Submit a recording
            </Link>
          </Button>
          <Button asChild variant="secondary">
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
          className="flex h-auto w-full justify-between gap-2 overflow-x-auto sm:justify-start sm:gap-6 rounded-none border-b bg-transparent p-0 [scrollbar-width:none]"
        >
          {tabNames.map((tab) => {
            const { label } = TABS[tab]
            const onPrefetch = () => prefetchTab(tab)
            return (
              <TabsTrigger
                key={tab}
                value={tab}
                onPointerEnter={onPrefetch}
                onFocus={onPrefetch}
                className="shrink-0 rounded-none border-b-2 border-transparent px-0 py-3.5 text-sm transition-colors hover:text-foreground focus-visible:ring-inset sm:text-base focus-visible:ring-offset-0 data-[state=active]:border-foreground data-[state=active]:bg-transparent"
              >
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
          ) : tab === 'history' ? (
            <TabsContent key={tab} value={tab}>
              <LazyHistoryClient />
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

'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useInfiniteQuery } from '@tanstack/react-query'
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

import { AskLibraryPanel } from '@/components/hub/AskLibraryPanel'
import { ArcCard } from '@/components/shared/ArcCard'
import { AuthorizationGate } from '@/components/shared/AuthorizationGate'
import { ServiceUnavailableState } from '@/components/shared/ServiceUnavailableState'
import { SourceCard } from '@/components/shared/SourceCard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getPlaylists, getSources } from '@/lib/api/endpoints'
import { useAuth } from '@/providers/auth-provider'
import { type PlaylistShallow, type SourceShallow } from '@/types/api'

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
const shortLabels: Record<HubTab, string> = {
  submissions: 'Links',
  uploads: 'Uploads',
  bookmarks: 'Saved',
  arcs: 'Arcs',
  ask: 'Ask',
}
const tabNames = Object.keys(TABS) as HubTab[]

function LibraryItems({ tab, uid }: { tab: Exclude<HubTab, 'ask'>; uid: string }) {
  const [filter, setFilter] = useState('')
  const meta = TABS[tab]
  const query = useInfiniteQuery({
    queryKey: ['library', uid, tab],
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }): Promise<Array<SourceShallow | PlaylistShallow>> => {
      const params = { limit: PAGE_SIZE, offset: pageParam }
      return 'filter' in meta
        ? getSources({ ...params, only_my: meta.filter }, { signal })
        : getPlaylists({ ...params, only_my: true }, { signal })
    },
    getNextPageParam: (page, _, offset) =>
      page.length === PAGE_SIZE ? offset + page.length : undefined,
    retry: false,
    staleTime: 30_000,
  })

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

  const items = query.data.pages.flat()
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

  const needle = filter.trim().toLowerCase()
  const matches = items.filter((item) => {
    const text =
      'source_id' in item
        ? `${item.title ?? ''} ${item.creator_name ?? ''}`
        : `${item.name || item.title || ''} ${item.description ?? ''}`
    return text.toLowerCase().includes(needle)
  })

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
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, isAuthReady } = useAuth()
  const activeTab = tabNames.find((name) => name === searchParams.get('tab')) ?? 'submissions'

  const setTab = (next: string) => {
    const p = new URLSearchParams(searchParams.toString())
    p.set('tab', next)
    router.push('/myhub?' + p.toString(), { scroll: false })
  }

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
            return (
              <TabsTrigger
                key={tab}
                value={tab}
                className="flex-col gap-1.5 text-xs sm:flex-row sm:text-sm rounded-none border-b-2 border-transparent px-0.5 py-3.5 transition-colors hover:text-foreground focus-visible:ring-inset focus-visible:ring-offset-0 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none"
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
              <AskLibraryPanel />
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

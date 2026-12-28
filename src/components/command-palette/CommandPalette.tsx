'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTheme } from 'next-themes'
import {
  AlertCircle,
  Compass,
  CreditCard,
  ExternalLink,
  FileText,
  Globe,
  History,
  Layers,
  Library,
  Loader2,
  MessageSquareQuote,
  Moon,
  PlusCircle,
  Search,
  Sun,
  User,
} from 'lucide-react'

import { HighlightText } from '@/components/shared/HighlightText'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useMediaLookup } from '@/hooks/use-media-lookup'
import { getSources, searchSpokenMoments } from '@/lib/api/endpoints'
import { formatSeconds, parseTimeToSeconds } from '@/lib/format-timestamp'
import { getSourceTypeMeta } from '@/lib/media-url'
import { cn } from '@/lib/utils'
import { type SourceShallow, type SpokenSearchHit } from '@/types/api'

export interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface QuickCommand {
  id: string
  label: string
  keywords: string
  href?: string
  icon: React.ComponentType<{ className?: string }>
  action?: 'toggle-theme'
}

interface PaletteItem {
  id: string
  disabled?: boolean
  onSelect: () => void
  className?: string
  content: React.ReactNode
}

interface PaletteGroup {
  id: string
  heading: string
  items: PaletteItem[]
}

const QUICK_COMMANDS: readonly QuickCommand[] = [
  {
    id: 'discover',
    label: 'Discover',
    keywords: 'home feed featured discover',
    href: '/',
    icon: Compass,
  },
  {
    id: 'explore',
    label: 'Explore',
    keywords: 'browse search directory catalog explore',
    href: '/explore',
    icon: Globe,
  },
  {
    id: 'submit',
    label: 'Submit & Upload',
    keywords: 'transcribe summarize paste url upload audio video',
    href: '/submit',
    icon: PlusCircle,
  },
  {
    id: 'myhub',
    label: 'My Library',
    keywords: 'library bookmarks uploads submits saved hub',
    href: '/myhub',
    icon: Library,
  },
  {
    id: 'history',
    label: 'Studio History',
    keywords: 'studio sandbox outputs generations history',
    href: '/history',
    icon: History,
  },
  {
    id: 'create-arc',
    label: 'Create New Arc',
    keywords: 'new arc playlist collection group sources',
    href: '/arc/createArc',
    icon: Layers,
  },
  {
    id: 'plans',
    label: 'Plans & Credits',
    keywords: 'billing credits minutes pricing subscription upgrade',
    href: '/plans',
    icon: CreditCard,
  },
  {
    id: 'account',
    label: 'Account',
    keywords: 'profile settings account billing',
    href: '/account',
    icon: User,
  },
  {
    id: 'toggle-theme',
    label: 'Toggle Theme',
    keywords: 'dark light mode appearance theme',
    icon: Sun,
    action: 'toggle-theme',
  },
]

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter()
  const { resolvedTheme, setTheme } = useTheme()
  const listboxId = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const itemRefs = React.useRef<Map<number, HTMLDivElement>>(new Map())

  const [query, setQuery] = React.useState('')
  const [debouncedQuery, setDebouncedQuery] = React.useState('')
  const [activeIndex, setActiveIndex] = React.useState(0)

  const lookup = useMediaLookup(open ? query : '')
  const parsedUrl = lookup?.media

  React.useEffect(() => {
    if (open) return
    setQuery('')
    setDebouncedQuery('')
    setActiveIndex(0)
  }, [open])

  React.useEffect(() => {
    const trimmed = query.trim()
    if (!trimmed || parsedUrl) {
      setDebouncedQuery('')
      return
    }
    const timer = setTimeout(() => setDebouncedQuery(trimmed), 150)
    return () => clearTimeout(timer)
  }, [query, parsedUrl])

  const searchEnabled = open && !parsedUrl && debouncedQuery.length >= 2

  const spokenQuery = useQuery<SpokenSearchHit[]>({
    queryKey: ['palette-spoken', debouncedQuery],
    queryFn: ({ signal }) =>
      searchSpokenMoments({ q: debouncedQuery, limit: 5 }, { signal }).then((res) =>
        Array.isArray(res?.hits) ? res.hits : [],
      ),
    enabled: searchEnabled,
    staleTime: 60_000,
    retry: false,
  })

  const sourcesQuery = useQuery<SourceShallow[]>({
    queryKey: ['palette-sources', debouncedQuery],
    queryFn: ({ signal }) =>
      getSources({ q: debouncedQuery, limit: 6 }, { signal }).then((items) =>
        Array.isArray(items) ? items : [],
      ),
    enabled: searchEnabled,
    staleTime: 60_000,
    retry: false,
  })

  const spoken = React.useMemo(
    () => (searchEnabled && query.trim() === debouncedQuery ? (spokenQuery.data ?? []) : []),
    [searchEnabled, query, debouncedQuery, spokenQuery.data],
  )
  const sources = React.useMemo(
    () => (searchEnabled && query.trim() === debouncedQuery ? (sourcesQuery.data ?? []) : []),
    [searchEnabled, query, debouncedQuery, sourcesQuery.data],
  )
  const isSearching =
    searchEnabled &&
    ((spokenQuery.isPending && !spokenQuery.isError) ||
      (sourcesQuery.isPending && !sourcesQuery.isError))
  const hasSearchError = spokenQuery.isError || sourcesQuery.isError
  const searchFailed =
    searchEnabled &&
    !isSearching &&
    query.trim() === debouncedQuery &&
    ((spokenQuery.isError && sourcesQuery.isError) ||
      (hasSearchError && spoken.length === 0 && sources.length === 0))

  const filteredQuickCommands = React.useMemo(() => {
    const trimmed = query.trim().toLowerCase()
    if (parsedUrl) return []
    if (!trimmed) return QUICK_COMMANDS
    return QUICK_COMMANDS.filter(
      (c) => c.label.toLowerCase().includes(trimmed) || c.keywords.includes(trimmed),
    )
  }, [query, parsedUrl])

  const navigate = React.useCallback(
    (href: string) => {
      onOpenChange(false)
      router.push(href)
    },
    [onOpenChange, router],
  )

  const handleQuickCommand = React.useCallback(
    (cmd: QuickCommand) => {
      if (cmd.action === 'toggle-theme') {
        setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
        onOpenChange(false)
      } else if (cmd.href) {
        navigate(cmd.href)
      }
    },
    [navigate, onOpenChange, resolvedTheme, setTheme],
  )

  const groups = React.useMemo<PaletteGroup[]>(() => {
    const result: PaletteGroup[] = []

    if (lookup) {
      result.push({
        id: 'lookup',
        heading: lookup.media.platformName,
        items: [
          {
            id: `lookup-${lookup.href}`,
            disabled: lookup.pending,
            onSelect: () => navigate(lookup.href),
            content: (
              <>
                {lookup.pending ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0 flex-1">
                  {!lookup.pending && <p className="font-medium">{lookup.action}</p>}
                  <p className="truncate text-xs text-muted-foreground">{lookup.description}</p>
                </div>
                {!lookup.pending && (
                  <span className="ml-auto text-xs tracking-widest text-muted-foreground">
                    Enter
                  </span>
                )}
              </>
            ),
          },
        ],
      })
    }

    if (!parsedUrl && spoken.length > 0) {
      result.push({
        id: 'spoken',
        heading: 'Spoken Moments',
        items: spoken.map((hit, idx) => {
          const startSec = parseTimeToSeconds(hit.start) ?? 0
          return {
            id: `spoken-${hit.source_type}-${hit.source_id}-${startSec}-${idx}`,
            className: 'items-start py-2.5',
            onSelect: () =>
              navigate(
                `/${encodeURIComponent(hit.source_type)}/${encodeURIComponent(hit.source_id)}?t=${Math.floor(startSec)}`,
              ),
            content: (
              <>
                <MessageSquareQuote
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex shrink-0 items-center rounded bg-accent px-1.5 py-0.5 font-mono text-[11px] font-medium text-accent-foreground">
                      [{formatSeconds(startSec)}]
                    </span>
                    <span className="truncate text-xs font-medium text-foreground">
                      {hit.title?.trim() || 'Untitled source'}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    <HighlightText text={hit.text} query={debouncedQuery} />
                  </p>
                </div>
              </>
            ),
          }
        }),
      })
    }

    if (!parsedUrl && sources.length > 0) {
      result.push({
        id: 'sources',
        heading: 'Summaries',
        items: sources.map((source) => {
          const meta = getSourceTypeMeta(source.source_type)
          return {
            id: `source-${source.source_type}-${source.source_id}`,
            onSelect: () =>
              navigate(
                `/${encodeURIComponent(source.source_type)}/${encodeURIComponent(source.source_id)}`,
              ),
            content: (
              <>
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    <HighlightText
                      text={source.title?.trim() || 'Untitled source'}
                      query={debouncedQuery}
                    />
                  </p>
                  {source.creator_name && (
                    <p className="truncate text-xs text-muted-foreground">{source.creator_name}</p>
                  )}
                </div>
                <span
                  className={cn(
                    'ml-2 shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium',
                    meta.badgeClass,
                  )}
                >
                  {meta.shortLabel}
                </span>
              </>
            ),
          }
        }),
      })
    }

    if (filteredQuickCommands.length > 0) {
      result.push({
        id: 'navigation',
        heading: 'Navigation',
        items: filteredQuickCommands.map((cmd) => {
          const Icon =
            cmd.action === 'toggle-theme' ? (resolvedTheme === 'dark' ? Sun : Moon) : cmd.icon
          return {
            id: `nav-${cmd.id}`,
            onSelect: () => handleQuickCommand(cmd),
            content: (
              <>
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span>{cmd.label}</span>
              </>
            ),
          }
        }),
      })
    }

    return result
  }, [
    debouncedQuery,
    filteredQuickCommands,
    handleQuickCommand,
    lookup,
    navigate,
    parsedUrl,
    resolvedTheme,
    sources,
    spoken,
  ])

  const flatItems = React.useMemo(() => groups.flatMap((g) => g.items), [groups])

  React.useEffect(() => {
    setActiveIndex((prev) => {
      if (flatItems.length === 0) return 0
      return prev >= flatItems.length ? 0 : prev
    })
  }, [flatItems.length])

  const activeItem = flatItems[activeIndex]

  const scrollOptionIntoView = React.useCallback((index: number) => {
    itemRefs.current.get(index)?.scrollIntoView({ block: 'nearest' })
  }, [])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (flatItems.length === 0) return

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      const next = (activeIndex + 1) % flatItems.length
      setActiveIndex(next)
      scrollOptionIntoView(next)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      const next = (activeIndex - 1 + flatItems.length) % flatItems.length
      setActiveIndex(next)
      scrollOptionIntoView(next)
    } else if (e.key === 'Enter') {
      if (activeItem && !activeItem.disabled) {
        e.preventDefault()
        activeItem.onSelect()
      }
    }
  }

  const showEmpty =
    !parsedUrl &&
    !isSearching &&
    !searchFailed &&
    debouncedQuery.length >= 2 &&
    query.trim() === debouncedQuery &&
    spoken.length === 0 &&
    sources.length === 0 &&
    filteredQuickCommands.length === 0

  let runningIndex = 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[calc(100%-1.5rem)] max-w-xl overflow-hidden p-0 shadow-xl"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          inputRef.current?.focus()
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          const triggers = document.querySelectorAll<HTMLButtonElement>('[data-palette-trigger]')
          Array.from(triggers)
            .find((el) => el.offsetWidth > 0)
            ?.focus({ preventScroll: true })
        }}
        hideCloseButton
      >
        <DialogTitle className="sr-only">Search Alphy</DialogTitle>
        <DialogDescription className="sr-only">
          Search summaries, spoken moments, paste a media URL, or jump to a page
        </DialogDescription>

        <div className="flex h-full w-full flex-col overflow-hidden rounded-xl bg-popover text-popover-foreground">
          <div className="flex items-center border-b border-border px-3">
            <Search className="mr-2.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-label="Search Alphy"
              aria-expanded={groups.length > 0}
              aria-controls={groups.length > 0 ? listboxId : undefined}
              aria-autocomplete="list"
              aria-activedescendant={activeItem ? `${listboxId}-opt-${activeIndex}` : undefined}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search or paste a link"
              className="flex h-12 w-full rounded-md bg-transparent py-3 text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </div>

          <div className="max-h-[min(60dvh,420px)] overflow-y-auto overflow-x-hidden">
            {!parsedUrl && isSearching && (
              <div
                role="status"
                className="flex items-center gap-2 px-4 py-3 text-xs text-muted-foreground"
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Searching…
              </div>
            )}

            {searchFailed && (
              <div
                role="alert"
                className="flex items-center gap-2 px-4 py-3 text-xs text-destructive"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Could not search the archive. Try again in a moment.
              </div>
            )}

            {groups.length > 0 && (
              <div id={listboxId} role="listbox" aria-label="Search results">
                {groups.map((group, groupIdx) => {
                  const groupHeadingId = `${listboxId}-group-${group.id}`
                  return (
                    <React.Fragment key={group.id}>
                      {groupIdx > 0 && <div className="-mx-1 h-px bg-border" role="presentation" />}
                      <div
                        role="group"
                        aria-labelledby={groupHeadingId}
                        className="overflow-hidden p-1.5 text-foreground"
                      >
                        <div
                          id={groupHeadingId}
                          className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground"
                        >
                          {group.heading}
                        </div>
                        {group.items.map((item) => {
                          const idx = runningIndex++
                          const selected = idx === activeIndex
                          return (
                            <div
                              key={item.id}
                              id={`${listboxId}-opt-${idx}`}
                              ref={(el) => {
                                if (el) itemRefs.current.set(idx, el)
                                else itemRefs.current.delete(idx)
                              }}
                              role="option"
                              aria-selected={selected}
                              aria-disabled={item.disabled || undefined}
                              data-selected={selected ? 'true' : undefined}
                              onMouseMove={() => {
                                if (activeIndex !== idx) setActiveIndex(idx)
                              }}
                              onClick={() => {
                                if (!item.disabled) item.onSelect()
                              }}
                              className={cn(
                                'relative flex cursor-default select-none items-center gap-2 rounded-md px-2.5 py-2.5 text-sm outline-none transition-colors',
                                selected && 'bg-accent text-accent-foreground',
                                item.disabled && 'pointer-events-none opacity-50',
                                item.className,
                              )}
                            >
                              {item.content}
                            </div>
                          )
                        })}
                      </div>
                    </React.Fragment>
                  )
                })}
              </div>
            )}

            {showEmpty && (
              <div role="status" className="space-y-2 py-8 text-center text-sm text-muted-foreground">
                <p>No matching summaries or commands.</p>
                <button
                  type="button"
                  onClick={() => navigate(`/research/sample-ai-pricing-margins`)}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Open sample spoken research dossier
                </button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTheme } from 'next-themes'
import {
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
  Sun,
  User,
} from 'lucide-react'

import { HighlightText } from '@/components/shared/HighlightText'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command'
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

  const [query, setQuery] = React.useState('')
  const [debouncedQuery, setDebouncedQuery] = React.useState('')
  const lookup = useMediaLookup(open ? query : '')
  const parsedUrl = lookup?.media
  const [search, setSearch] = React.useState<{
    loading: boolean
    spoken: SpokenSearchHit[]
    sources: SourceShallow[]
  }>({ loading: false, spoken: [], sources: [] })

  React.useEffect(() => {
    if (open) return
    setQuery('')
    setDebouncedQuery('')
    setSearch({ loading: false, spoken: [], sources: [] })
  }, [open])

  React.useEffect(() => {
    const trimmed = query.trim()
    if (!trimmed || parsedUrl) {
      setDebouncedQuery('')
      return
    }
    const timer = setTimeout(() => setDebouncedQuery(trimmed), 250)
    return () => clearTimeout(timer)
  }, [query, parsedUrl])

  React.useEffect(() => {
    if (!open || parsedUrl || debouncedQuery.length < 2) {
      setSearch({ loading: false, spoken: [], sources: [] })
      return
    }
    const controller = new AbortController()
    setSearch((prev) => ({ ...prev, loading: true }))
    void Promise.all([
      searchSpokenMoments({ q: debouncedQuery, limit: 5 }, { signal: controller.signal })
        .then((res) => (Array.isArray(res?.hits) ? res.hits : []))
        .catch(() => []),
      getSources({ q: debouncedQuery, limit: 6 }, { signal: controller.signal })
        .then((items) => (Array.isArray(items) ? items : []))
        .catch(() => []),
    ]).then(([spoken, sources]) => {
      if (!controller.signal.aborted) setSearch({ loading: false, spoken, sources })
    })
    return () => controller.abort()
  }, [open, parsedUrl, debouncedQuery])

  const filteredQuickCommands = React.useMemo(() => {
    const trimmed = query.trim().toLowerCase()
    if (parsedUrl) return []
    if (!trimmed) return QUICK_COMMANDS
    return QUICK_COMMANDS.filter(
      (c) => c.label.toLowerCase().includes(trimmed) || c.keywords.includes(trimmed),
    )
  }, [query, parsedUrl])

  const navigate = (href: string) => {
    onOpenChange(false)
    router.push(href)
  }

  const handleQuickCommand = (cmd: QuickCommand) => {
    if (cmd.action === 'toggle-theme') {
      setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
      onOpenChange(false)
    } else if (cmd.href) {
      navigate(cmd.href)
    }
  }

  const showEmpty =
    !parsedUrl &&
    !search.loading &&
    debouncedQuery.length >= 2 &&
    search.spoken.length === 0 &&
    search.sources.length === 0 &&
    filteredQuickCommands.length === 0

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      onCloseAutoFocus={(event) => {
        event.preventDefault()
        const triggers = document.querySelectorAll<HTMLButtonElement>('[data-palette-trigger]')
        Array.from(triggers)
          .find((el) => el.offsetWidth > 0)
          ?.focus({ preventScroll: true })
      }}
      shouldFilter={false}
      title="Search Alphy"
      description="Search summaries, spoken moments, paste a media URL, or jump to a page"
      className="w-[calc(100%-1.5rem)] max-w-xl"
    >
      <CommandInput
        aria-label="Search Alphy"
        value={query}
        onValueChange={setQuery}
        placeholder="Search or paste a link"
      />
      <CommandList className="max-h-[min(60dvh,420px)]">
        {lookup && (
          <CommandGroup heading={lookup.media.platformName}>
            <CommandItem
              value={lookup.href}
              disabled={lookup.pending}
              onSelect={() => navigate(lookup.href)}
            >
              {lookup.pending ? <Loader2 className="animate-spin" /> : <ExternalLink />}
              <div className="min-w-0 flex-1">
                {!lookup.pending && <p className="font-medium">{lookup.action}</p>}
                <p className="truncate text-xs text-muted-foreground">{lookup.description}</p>
              </div>
              {!lookup.pending && <CommandShortcut>Enter</CommandShortcut>}
            </CommandItem>
          </CommandGroup>
        )}

        {!parsedUrl && search.loading && (
          <div className="flex items-center gap-2 px-4 py-3 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Searching…
          </div>
        )}

        {!parsedUrl && query.trim() === debouncedQuery && search.spoken.length > 0 && (
          <>
            <CommandGroup heading="Spoken Moments">
              {search.spoken.map((hit, idx) => {
                const startSec = parseTimeToSeconds(hit.start) ?? 0
                return (
                  <CommandItem
                    key={`spoken-${hit.source_type}-${hit.source_id}-${startSec}-${idx}`}
                    value={`spoken-${hit.source_id}-${idx}`}
                    onSelect={() =>
                      navigate(
                        `/${encodeURIComponent(hit.source_type)}/${encodeURIComponent(hit.source_id)}?t=${Math.floor(startSec)}`,
                      )
                    }
                    className="items-start py-2.5"
                  >
                    <MessageSquareQuote className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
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
                  </CommandItem>
                )
              })}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        {!parsedUrl && query.trim() === debouncedQuery && search.sources.length > 0 && (
          <>
            <CommandGroup heading="Summaries">
              {search.sources.map((source) => {
                const meta = getSourceTypeMeta(source.source_type)
                return (
                  <CommandItem
                    key={`source-${source.source_type}-${source.source_id}`}
                    value={`source-${source.source_type}-${source.source_id}`}
                    onSelect={() =>
                      navigate(
                        `/${encodeURIComponent(source.source_type)}/${encodeURIComponent(source.source_id)}`,
                      )
                    }
                  >
                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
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
                  </CommandItem>
                )
              })}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        {filteredQuickCommands.length > 0 && (
          <CommandGroup heading="Navigation">
            {filteredQuickCommands.map((cmd) => {
              const Icon =
                cmd.action === 'toggle-theme' ? (resolvedTheme === 'dark' ? Sun : Moon) : cmd.icon
              return (
                <CommandItem
                  key={cmd.id}
                  value={`nav-${cmd.id}`}
                  onSelect={() => handleQuickCommand(cmd)}
                >
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <span>{cmd.label}</span>
                </CommandItem>
              )
            })}
          </CommandGroup>
        )}

        {showEmpty && <CommandEmpty>No matching summaries or commands.</CommandEmpty>}
      </CommandList>
    </CommandDialog>
  )
}

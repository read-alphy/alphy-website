'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTheme } from 'next-themes'
import {
  Check,
  ChevronDown,
  Clock,
  Compass,
  CreditCard,
  Globe,
  History,
  Info,
  Layers,
  Library,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  PlusCircle,
  Search,
  Shield,
  Sun,
  User,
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
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { getPlaylists, getSources } from '@/lib/api/endpoints'
import { CURATED_ARCS } from '@/lib/curated-arcs'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'

const SIDEBAR_STORAGE_KEY = 'alphy:sidebar-collapsed'
const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring'

export interface NavItem {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  exact?: boolean
}

export interface SidebarArcEntry {
  uid: string
  name: string
}

export const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  { href: '/', label: 'Discover', icon: Compass, exact: true },
  { href: '/explore', label: 'Explore', icon: Globe },
  { href: '/submit', label: 'Submit', icon: PlusCircle },
  { href: '/myhub', label: 'My Library', icon: Library },
  { href: '/history', label: 'History', icon: History },
]

const THEME_OPTIONS = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
] as const

const INFO_MENU_LINKS = [
  { href: '/about', label: 'About', icon: Info },
  { href: '/privacypolicy', label: 'Privacy Policy', icon: Shield },
] as const

export function isNavItemActive(pathname: string, item: NavItem): boolean {
  return item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`)
}

function MaybeTooltip({
  show,
  label,
  children,
}: {
  show: boolean
  label: string
  children: React.ReactElement
}) {
  return show ? (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  ) : (
    children
  )
}

export function BrandLogo({
  showWordmark = true,
  compact = false,
}: {
  showWordmark?: boolean
  compact?: boolean
}) {
  const size = compact ? 'h-6 w-6' : 'h-7 w-7'
  return (
    <span className="flex items-center gap-2">
      <img
        src="/img/ALPHY_BG_REMOVED_DARK.png"
        alt={showWordmark ? '' : 'Alphy'}
        className={cn(size, 'shrink-0 object-contain dark:hidden')}
      />
      <img
        src="/img/ALPHY_BG_REMOVED_LIGHT.png"
        alt={showWordmark ? '' : 'Alphy'}
        className={cn('hidden', size, 'shrink-0 object-contain dark:block')}
      />
      {showWordmark && (
        <span
          className={cn(
            'font-serif font-semibold tracking-tight',
            compact ? 'pt-1 text-2xl' : 'pt-1 text-[28px]',
          )}
        >
          Alphy
        </span>
      )}
    </span>
  )
}

export function ThemeMenuButton({
  collapsed = false,
  compact = false,
}: {
  collapsed?: boolean
  compact?: boolean
}) {
  const { theme, resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), [])

  const CurrentIcon = !mounted ? Monitor : resolvedTheme === 'dark' ? Moon : Sun
  const currentLabel = !mounted
    ? 'Theme'
    : theme === 'system'
      ? 'System'
      : theme === 'dark'
        ? 'Dark'
        : 'Light'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size={collapsed || compact ? 'icon' : 'sm'}
          aria-label="Switch theme"
          className={cn(
            'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-primary',
            !collapsed && !compact && 'h-8 gap-2 px-2.5 text-xs font-medium',
          )}
        >
          <CurrentIcon className="h-4 w-4" aria-hidden="true" />
          {!collapsed && !compact && <span>{currentLabel}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="top">
        {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
          <DropdownMenuItem key={value} onSelect={() => setTheme(value)}>
            <Icon className="h-4 w-4" />
            <span>{label}</span>
            {mounted && theme === value && <Check className="ml-auto h-3.5 w-3.5" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function useSidebarArcs(): { arcs: SidebarArcEntry[]; isCuratedFallback: boolean } {
  const { user, isAuthReady } = useAuth()
  const { data } = useQuery({
    queryKey: ['sidebar-arcs', user?.uid],
    queryFn: ({ signal }) => getPlaylists({ only_my: Boolean(user), limit: 6 }, { signal }),
    enabled: isAuthReady,
    staleTime: 60_000,
  })

  return React.useMemo(
    () =>
      data && data.length > 0
        ? {
            arcs: data
              .slice(0, 6)
              .map((a) => ({ uid: a.uid, name: a.name?.trim() || a.title?.trim() || 'Untitled Arc' })),
            isCuratedFallback: false,
          }
        : {
            arcs: CURATED_ARCS.slice(0, 4).map((a) => ({ uid: a.arc_id, name: a.name })),
            isCuratedFallback: true,
          },
    [data],
  )
}

export function CreditsChip({
  credits,
  loading,
  unavailable,
  collapsed = false,
  onClick,
}: {
  credits: number
  loading: boolean
  unavailable: boolean
  collapsed?: boolean
  onClick?: () => void
}) {
  const mins = Math.floor(credits)
  return (
    <MaybeTooltip
      show={collapsed}
      label={unavailable ? 'Credits unavailable' : loading ? 'Loading credits…' : `${mins} min left`}
    >
      <Link
        href="/plans"
        onClick={onClick}
        aria-label={
          collapsed
            ? unavailable
              ? 'Credits unavailable'
              : loading
                ? 'Credits loading'
                : `Credits ${mins} min remaining`
            : undefined
        }
        className={cn(
          'flex items-center rounded-lg border border-sidebar-border bg-background/70 text-xs transition-colors hover:border-primary/40',
          FOCUS_RING,
          collapsed
            ? 'h-9 w-9 justify-center font-mono text-[11px] font-semibold hover:text-primary'
            : 'justify-between px-3 py-2',
        )}
      >
        {collapsed ? (
          unavailable ? (
            '—'
          ) : loading ? (
            '…'
          ) : (
            mins
          )
        ) : (
          <>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Credits
            </span>
            <span className="font-mono font-semibold text-foreground">
              {unavailable ? '—' : loading ? '…' : `${mins} min`}
              <span className="sr-only">
                {unavailable ? ' unavailable' : loading ? ' loading' : ' remaining'}
              </span>
            </span>
          </>
        )}
      </Link>
    </MaybeTooltip>
  )
}

export function SidebarNavList({
  pathname,
  arcs,
  collapsed = false,
  onNavigate,
  onSelectHref,
}: {
  pathname: string
  arcs: SidebarArcEntry[]
  collapsed?: boolean
  onNavigate?: () => void
  onSelectHref?: (href: string) => void
}) {
  const queryClient = useQueryClient()
  const { user } = useAuth()

  const prefetchExplore = React.useCallback(() => {
    void queryClient.prefetchInfiniteQuery({
      queryKey: ['archive', user?.uid, 'sources', '', false, false],
      initialPageParam: 0,
      queryFn: ({ signal }) =>
        getSources({ q: '', offset: 0, limit: 24 }, { signal }).then((sources) => ({
          sources,
          next: sources.length === 24 ? 24 : undefined,
        })),
      getNextPageParam: (page) => page.next,
      staleTime: 60_000,
    })
  }, [queryClient, user?.uid])

  const handleLinkClick = (href: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      onSelectHref?.(href)
    }
    onNavigate?.()
  }

  const itemClass = (active: boolean, extra?: string) =>
    cn(
      'flex items-center rounded-lg font-medium transition-colors',
      FOCUS_RING,
      active
        ? 'bg-sidebar-accent text-primary'
        : 'text-sidebar-foreground/80 hover:bg-sidebar-accent/70 hover:text-primary',
      extra,
    )

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-2.5 py-1">
      <nav aria-label="Main" className="flex flex-col gap-1">
        {PRIMARY_NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = isNavItemActive(pathname, item)
          const isExplore = item.href === '/explore'
          return (
            <MaybeTooltip key={item.href} show={collapsed} label={item.label}>
              <Link
                href={item.href}
                prefetch={true}
                onClick={handleLinkClick(item.href)}
                onPointerEnter={isExplore ? prefetchExplore : undefined}
                onFocus={isExplore ? prefetchExplore : undefined}
                aria-current={active ? 'page' : undefined}
                aria-label={item.label}
                className={itemClass(
                  active,
                  cn('gap-3 px-3 py-2.5 text-sm', collapsed && 'justify-center px-0'),
                )}
              >
                <Icon
                  className={cn('h-4 w-4 shrink-0', active ? 'text-primary' : 'text-muted-foreground')}
                  aria-hidden="true"
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            </MaybeTooltip>
          )
        })}
      </nav>

      <Separator className="bg-sidebar-border" />

      <div className="flex flex-col gap-1">
        {collapsed ? (
          <MaybeTooltip show label="New Arc">
            <Link
              href="/arc/createArc"
              prefetch={true}
              onClick={handleLinkClick('/arc/createArc')}
              aria-label="Create New Arc"
              className={cn(
                'mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-primary',
                FOCUS_RING,
              )}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </Link>
          </MaybeTooltip>
        ) : (
          <>
            <div className="flex items-center justify-between px-2.5 py-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Arcs
              </span>
              <Link
                href="/arc/createArc"
                prefetch={true}
                onClick={handleLinkClick('/arc/createArc')}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-primary transition-colors hover:bg-sidebar-accent',
                  FOCUS_RING,
                )}
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                New Arc
              </Link>
            </div>
            <nav aria-label="Arcs" className="flex flex-col gap-1">
              {arcs.map((arc) => {
                const arcHref = `/arc/${encodeURIComponent(arc.uid)}`
                const active = pathname === arcHref
                return (
                  <Link
                    key={arc.uid}
                    href={arcHref}
                    prefetch={true}
                    onClick={handleLinkClick(arcHref)}
                    aria-current={active ? 'page' : undefined}
                    className={itemClass(active, 'gap-2 px-2.5 py-1.5 text-xs')}
                  >
                    <Layers className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="truncate">{arc.name}</span>
                  </Link>
                )
              })}
            </nav>
          </>
        )}
      </div>
    </div>
  )
}

export interface AppSidebarProps {
  onOpenCommandPalette: () => void
}

export function AppSidebar({ onOpenCommandPalette }: AppSidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, isAuthReady, credits, isStatusLoading, isStatusError, logout } = useAuth()
  const { arcs } = useSidebarArcs()
  const [collapsed, setCollapsed] = React.useState(false)
  const [pendingHref, setPendingHref] = React.useState<string | null>(null)

  React.useEffect(() => {
    setPendingHref(null)
  }, [pathname])

  const handleSelectHref = React.useCallback(
    (href: string) => {
      if (href !== pathname) {
        setPendingHref(href)
      }
    },
    [pathname],
  )

  const activePathname = pendingHref ?? pathname

  React.useEffect(() => {
    try {
      if (window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1') setCollapsed(true)
    } catch {
      /* ignore */
    }
  }, [])

  const toggleCollapsed = React.useCallback(() => {
    setCollapsed(!collapsed)
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? '0' : '1')
    } catch {
      /* Storage is optional. */
    }
  }, [collapsed])

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        toggleCollapsed()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggleCollapsed])

  const userInitial = (user?.displayName || user?.email || 'A').trim().charAt(0).toUpperCase() || 'A'

  return (
    <aside
      aria-label="Primary navigation"
      className={cn(
        'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 lg:flex',
        collapsed ? 'w-[64px]' : 'w-[232px] xl:w-[252px]',
      )}
    >
      <div className="flex flex-col gap-4 p-3">
        <div className={cn('flex items-center', collapsed ? 'flex-col gap-2' : 'justify-between')}>
          <Link
            href="/"
            className={cn(
              'rounded-md px-1 py-0.5 text-sidebar-foreground transition-opacity hover:opacity-90',
              FOCUS_RING,
            )}
          >
            <BrandLogo showWordmark={!collapsed} />
          </Link>
          <MaybeTooltip show label={collapsed ? 'Expand sidebar (⌘B)' : 'Collapse sidebar (⌘B)'}>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleCollapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="h-8 w-8 text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </MaybeTooltip>
        </div>

        <MaybeTooltip show={collapsed} label="Search or paste URL… (⌘K)">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            data-palette-trigger=""
            aria-label={collapsed ? 'Search or paste URL' : undefined}
            aria-keyshortcuts="Control+k Meta+k"
            className={cn(
              'flex h-10 items-center rounded-lg border border-sidebar-border bg-background/75 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground',
              FOCUS_RING,
              collapsed ? 'mx-auto w-9 justify-center' : 'w-full gap-2 px-2.5 text-left',
            )}
          >
            <Search
              className={cn('shrink-0', collapsed ? 'h-4 w-4' : 'h-3.5 w-3.5')}
              aria-hidden="true"
            />
            {!collapsed && (
              <>
                <span className="min-w-0 flex-1 truncate">Search or paste URL</span>
                <kbd
                  aria-hidden="true"
                  className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium"
                >
                  ⌘K
                </kbd>
              </>
            )}
          </button>
        </MaybeTooltip>
      </div>

      <SidebarNavList
        pathname={activePathname}
        arcs={arcs}
        collapsed={collapsed}
        onSelectHref={handleSelectHref}
      />

      <div className="border-t border-sidebar-border p-2.5">
        <div className={cn('flex flex-col gap-2', collapsed && 'items-center')}>
          {user ? (
            <CreditsChip
              credits={credits}
              loading={isStatusLoading}
              unavailable={isStatusError}
              collapsed={collapsed}
            />
          ) : isAuthReady ? (
            <MaybeTooltip show={collapsed} label="Sign in">
              <Link
                href="/u/login"
                aria-label="Sign in"
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90',
                  collapsed ? 'h-9 w-9' : 'h-10 w-full px-3 text-sm',
                )}
              >
                <LogIn className={collapsed ? 'h-4 w-4' : 'h-3.5 w-3.5'} aria-hidden="true" />
                {!collapsed && 'Sign in'}
              </Link>
            </MaybeTooltip>
          ) : null}

          <div
            className={cn('flex items-center', collapsed ? 'flex-col gap-1.5' : 'justify-between gap-1')}
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    'flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent',
                    FOCUS_RING,
                    collapsed ? 'h-9 w-9 justify-center p-0' : 'min-w-0 flex-1',
                  )}
                >
                  <span className="sr-only">{collapsed || user ? 'Account menu' : 'Account'}</span>
                  <span
                    aria-hidden="true"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground"
                  >
                    {user ? userInitial : <User className="h-3.5 w-3.5" aria-hidden="true" />}
                  </span>
                  {!collapsed && (
                    <>
                      <span className="min-w-0 flex-1 truncate text-left">
                        {user ? user.displayName || user.email || 'Account' : 'Menu'}
                      </span>
                      <ChevronDown
                        className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" side="top" className="w-52">
                {user && (
                  <>
                    <DropdownMenuLabel className="truncate font-normal">
                      {user.email || user.displayName || 'Signed in'}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem asChild>
                  <Link href={user ? '/account' : '/u/login'}>
                    {user ? <User className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
                    <span>{user ? 'Account' : 'Sign in'}</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/plans">
                    <CreditCard className="h-4 w-4" />
                    <span>Plans &amp; Credits</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {INFO_MENU_LINKS.map(({ href, label, icon: Icon }) => (
                  <DropdownMenuItem key={href} asChild>
                    <Link href={href}>
                      <Icon className="h-4 w-4" />
                      <span>{label}</span>
                    </Link>
                  </DropdownMenuItem>
                ))}
                {user && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => void logout().then(() => router.push('/'))}>
                      <LogOut className="h-4 w-4" />
                      <span>Sign out</span>
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <ThemeMenuButton collapsed={collapsed} compact />
          </div>
        </div>
      </div>
    </aside>
  )
}

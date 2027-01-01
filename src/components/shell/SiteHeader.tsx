'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { Menu, Search } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { getSources } from '@/lib/api/endpoints'
import { exploreArcsInfiniteQuery, exploreShelvesQuery } from '@/lib/explore-shelves'
import { preloadFirebaseChunks } from '@/lib/firebase'
import { cn } from '@/lib/utils'
import { useAuth, useAuthSession } from '@/providers/auth-provider'

import { BrandLogo } from './BrandLogo'

const loadHeaderMenus = () => import('./SiteHeaderMenus')

const LazyAccountDropdown = dynamic(
  () => loadHeaderMenus().then((m) => m.AccountDropdown),
  { ssr: false },
)

const LazyMobileNavDrawer = dynamic(
  () => loadHeaderMenus().then((m) => m.MobileNavDrawer),
  { ssr: false },
)

const NAV = [
  { href: '/explore', label: 'Explore' },
  { href: '/explore?tab=arcs', label: 'Arcs' },
  { href: '/myhub', label: 'My Library' },
  { href: '/plans', label: 'Plans' },
] as const

function activeHref(pathname: string, tab: string | null): string | null {
  if (pathname === '/explore') return tab === 'arcs' ? '/explore?tab=arcs' : '/explore'
  if (pathname.startsWith('/arc/')) return '/explore?tab=arcs'
  if (pathname === '/history' || pathname === '/myhub') return '/myhub'
  if (pathname.startsWith('/plans')) return '/plans'
  return null
}

interface NavLinksProps {
  tab?: string | null
  className: string
  linkClassName: string
  onNavigate?: () => void
}

function NavLinks({ tab = null, className, linkClassName, onNavigate }: NavLinksProps) {
  const pathname = usePathname()
  const queryClient = useQueryClient()
  const { user } = useAuthSession()
  const active = activeHref(pathname, tab)

  const prefetchNav = (href: string) => {
    if (href === '/explore') {
      void queryClient.prefetchQuery(exploreShelvesQuery(user?.uid))
    } else if (href === '/explore?tab=arcs') {
      void queryClient.prefetchInfiniteQuery(exploreArcsInfiniteQuery(user?.uid))
    } else if (href === '/myhub' && user) {
      void queryClient.prefetchInfiniteQuery({
        queryKey: ['library', user.uid, 'submissions'],
        initialPageParam: 0,
        queryFn: ({ pageParam, signal }) =>
          getSources({ limit: 24, offset: pageParam, only_my: 'submits' }, { signal }),
        getNextPageParam: (page, _, offset) => (page.length === 24 ? offset + page.length : undefined),
        staleTime: 30_000,
      })
    }
  }

  return (
    <nav aria-label="Main" className={className}>
      {NAV.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          onClick={onNavigate}
          onPointerEnter={() => prefetchNav(href)}
          onFocus={() => prefetchNav(href)}
          aria-current={active === href ? 'page' : undefined}
          className={linkClassName}
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}

function NavLinksWithTab(props: NavLinksProps) {
  return <NavLinks {...props} tab={useSearchParams().get('tab')} />
}

// Static pages need a boundary around the query string.
function MainNav(props: NavLinksProps) {
  return (
    <React.Suspense fallback={<NavLinks {...props} />}>
      <NavLinksWithTab {...props} />
    </React.Suspense>
  )
}

function CreditsLink({ className, onClick }: { className?: string; onClick?: () => void }) {
  const { credits, isStatusLoading, isStatusError } = useAuth()
  const mins = `${Math.floor(credits).toLocaleString('en-US')} min`
  return (
    <Link
      href="/plans"
      onClick={onClick}
      className={cn('whitespace-nowrap tabular-nums transition-colors', className)}
    >
      {isStatusError ? (
        'Credits unavailable'
      ) : (
        <>
          <span className="sr-only">Credits </span>
          {isStatusLoading ? 'loading…' : `${mins} remaining`}
        </>
      )}
    </Link>
  )
}

export interface SiteHeaderProps {
  onOpenSearch: () => void
  onPreloadSearch: () => void
}

export function SiteHeader({ onOpenSearch, onPreloadSearch }: SiteHeaderProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, isAuthReady, logout } = useAuthSession()
  const [menuOpen, setMenuOpen] = React.useState(false)
  const [drawerMounted, setDrawerMounted] = React.useState(false)
  const menuTriggerRef = React.useRef<HTMLButtonElement>(null)
  const closeMenu = () => setMenuOpen(false)

  React.useEffect(() => setMenuOpen(false), [pathname])

  const signOut = () => {
    closeMenu()
    void logout()
      .then(() => router.push('/'))
      .catch(() => undefined)
  }

  const preloadDrawer = () => {
    void loadHeaderMenus()
  }

  const openMobileMenu = () => {
    setDrawerMounted(true)
    setMenuOpen(true)
  }

  const initial = (user?.displayName || user?.email || 'A').trim().charAt(0).toUpperCase() || 'A'
  const search = {
    type: 'button',
    onClick: onOpenSearch,
    onPointerEnter: onPreloadSearch,
    onFocus: onPreloadSearch,
    'data-palette-trigger': '',
    'aria-keyshortcuts': 'Control+k Meta+k',
  } as const

  return (
    <header className="sticky top-0 z-40 h-[var(--header-h)] border-b border-border bg-background text-foreground">
      <div className="page flex h-full items-center justify-between gap-6">
        <div className="flex items-center gap-10">
          <Link href="/" aria-label="Alphy home">
            <BrandLogo />
          </Link>
          <MainNav
            className="hidden items-center gap-1 lg:flex"
            linkClassName="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:text-foreground"
          />
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          <button
            {...search}
            className="flex h-9 items-center gap-2 rounded-md bg-secondary px-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <Search className="size-4" aria-hidden="true" />
            <span>
              Search<span className="sr-only"> or paste URL</span>
            </span>
            <kbd aria-hidden="true" className="ml-3 font-sans">
              ⌘K
            </kbd>
          </button>
          {user ? (
            <>
              <CreditsLink className="px-3 py-2 text-sm text-muted-foreground hover:text-foreground" />
              <LazyAccountDropdown
                initial={initial}
                userLabel={user.email || user.displayName || 'Signed in'}
                onSignOut={signOut}
              />
            </>
          ) : isAuthReady ? (
            <Link
              href="/u/login"
              onPointerEnter={preloadFirebaseChunks}
              onFocus={preloadFirebaseChunks}
              className="px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Sign in
            </Link>
          ) : null}
          <Button asChild size="sm" className="ml-1">
            <Link href="/submit">Submit a recording</Link>
          </Button>
        </div>

        <div className="-mr-2 flex items-center gap-1 lg:hidden">
          <Button {...search} variant="ghost" size="icon" aria-label="Search or paste URL">
            <Search className="!size-5" aria-hidden="true" />
          </Button>
          <Button
            ref={menuTriggerRef}
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Open navigation menu"
            aria-expanded={menuOpen}
            onPointerEnter={preloadDrawer}
            onFocus={preloadDrawer}
            onClick={openMobileMenu}
          >
            <Menu className="!size-5" aria-hidden="true" />
          </Button>
          {drawerMounted && (
            <LazyMobileNavDrawer
              open={menuOpen}
              onOpenChange={setMenuOpen}
              onClose={closeMenu}
              returnFocusTo={menuTriggerRef}
              isSignedIn={Boolean(user)}
              isAuthReady={isAuthReady}
              onSignOut={signOut}
              nav={
                <MainNav
                  className="flex flex-col divide-y divide-border"
                  linkClassName="flex min-h-16 items-center text-2xl aria-[current=page]:text-primary"
                  onNavigate={closeMenu}
                />
              }
              credits={<CreditsLink className="py-2" onClick={closeMenu} />}
            />
          )}
        </div>
      </div>
    </header>
  )
}

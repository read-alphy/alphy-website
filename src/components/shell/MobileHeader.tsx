'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { CreditCard, Info, LogIn, LogOut, Menu, Search, Shield, User } from 'lucide-react'

import {
  BrandLogo,
  CreditsChip,
  SidebarNavList,
  ThemeMenuButton,
  useSidebarArcs,
} from '@/components/shell/AppSidebar'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { useAuth } from '@/providers/auth-provider'

export interface MobileHeaderProps {
  onOpenCommandPalette: () => void
}

const FOOTER_LINKS = [
  { href: '/plans', label: 'Plans', icon: CreditCard },
  { href: '/about', label: 'About', icon: Info },
  { href: '/privacypolicy', label: 'Privacy', icon: Shield },
] as const

export function MobileHeader({ onOpenCommandPalette }: MobileHeaderProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, isAuthReady, credits, isStatusLoading, isStatusError, logout } = useAuth()
  const { arcs } = useSidebarArcs()
  const [drawerOpen, setDrawerOpen] = React.useState(false)

  React.useEffect(() => setDrawerOpen(false), [pathname])
  const closeDrawer = () => setDrawerOpen(false)

  const handleLogout = async () => {
    setDrawerOpen(false)
    await logout()
    router.push('/')
  }

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:hidden">
      <div className="flex items-center gap-2">
        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
          <SheetTrigger asChild>
            <Button type="button" variant="ghost" size="icon" aria-label="Open navigation menu">
              <Menu className="h-5 w-5" aria-hidden="true" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="flex w-[min(90vw,320px)] flex-col p-0">
            <SheetHeader className="border-b border-border px-4 py-3.5 text-left">
              <SheetTitle>
                <BrandLogo compact />
              </SheetTitle>
              <SheetDescription className="sr-only">
                Navigate Alphy pages, Arcs, and account settings
              </SheetDescription>
            </SheetHeader>

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden py-3">
              <SidebarNavList pathname={pathname} arcs={arcs} onNavigate={closeDrawer} />
            </div>

            <div className="border-t border-border p-3">
              {user ? (
                <div className="space-y-2">
                  <CreditsChip
                    credits={credits}
                    loading={isStatusLoading}
                    unavailable={isStatusError}
                    onClick={closeDrawer}
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button asChild variant="outline" size="sm" onClick={closeDrawer}>
                      <Link href="/account">
                        <User className="h-3.5 w-3.5" aria-hidden="true" />
                        Account
                      </Link>
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => void handleLogout()}>
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      Sign out
                    </Button>
                  </div>
                </div>
              ) : isAuthReady ? (
                <Button asChild size="sm" className="w-full">
                  <Link href="/u/login" onClick={closeDrawer}>
                    <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign in
                  </Link>
                </Button>
              ) : null}

              <div className="mt-3 flex items-center justify-center gap-4 text-xs text-muted-foreground">
                {FOOTER_LINKS.map(({ href, label, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={closeDrawer}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <Icon className="h-3 w-3" aria-hidden="true" />
                    {label}
                  </Link>
                ))}
              </div>
            </div>
          </SheetContent>
        </Sheet>
        <Link href="/">
          <BrandLogo compact />
        </Link>
      </div>

      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenCommandPalette}
          data-palette-trigger=""
          aria-label="Search or paste URL"
          className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Search</span>
          <kbd
            aria-hidden="true"
            className="hidden rounded border border-border bg-muted px-1 font-mono text-[10px] sm:inline-block"
          >
            ⌘K
          </kbd>
        </Button>
        <ThemeMenuButton compact />
      </div>
    </header>
  )
}

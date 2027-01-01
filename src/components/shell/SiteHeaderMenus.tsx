'use client'

import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import Link from 'next/link'
import { CreditCard, History, LogOut, User, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { BrandLogo } from './BrandLogo'
import { ThemeMenu } from './ThemeMenu'

const ACCOUNT_LINKS = [
  { href: '/account', label: 'Account', icon: User },
  { href: '/history', label: 'Studio History', icon: History },
  { href: '/plans', label: 'Plans & Credits', icon: CreditCard },
] as const

export interface AccountDropdownProps {
  initial: string
  userLabel: string
  onSignOut: () => void
}

export function AccountDropdown({ initial, userLabel, onSignOut }: AccountDropdownProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          className="grid size-9 place-items-center rounded-full bg-secondary text-sm transition-colors hover:bg-[hsl(var(--stone-hover))]"
        >
          {initial}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate">{userLabel}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {ACCOUNT_LINKS.map(({ href, label, icon: Icon }) => (
          <DropdownMenuItem key={href} asChild>
            <Link href={href}>
              <Icon className="size-4" />
              {label}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onSignOut}>
          <LogOut className="size-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export interface MobileNavDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onClose: () => void
  returnFocusTo: React.RefObject<HTMLButtonElement | null>
  isSignedIn: boolean
  isAuthReady: boolean
  onSignOut: () => void
  nav: React.ReactNode
  credits: React.ReactNode
}

export function MobileNavDrawer({
  open,
  onOpenChange,
  onClose,
  returnFocusTo,
  isSignedIn,
  isAuthReady,
  onSignOut,
  nav,
  credits,
}: MobileNavDrawerProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          onCloseAutoFocus={(e) => {
            e.preventDefault()
            returnFocusTo.current?.focus()
          }}
          className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background text-foreground data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
        >
          <DialogPrimitive.Title className="sr-only">Menu</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Alphy pages and account
          </DialogPrimitive.Description>
          <div className="page flex h-[var(--header-h)] shrink-0 items-center justify-between border-b border-border">
            <BrandLogo />
            <DialogPrimitive.Close asChild>
              <Button type="button" variant="ghost" size="icon" aria-label="Close" className="-mr-2">
                <X className="!size-5" aria-hidden="true" />
              </Button>
            </DialogPrimitive.Close>
          </div>
          <div className="page flex flex-1 flex-col pb-8 pt-4">
            {nav}
            <div className="mt-8 flex flex-col gap-2.5">
              <Button asChild size="lg">
                <Link href="/submit" onClick={onClose}>
                  Submit a recording
                </Link>
              </Button>
              {!isSignedIn && isAuthReady && (
                <Button asChild size="lg" variant="secondary">
                  <Link href="/u/login" onClick={onClose}>
                    Sign in
                  </Link>
                </Button>
              )}
            </div>
            <div className="mt-auto flex flex-wrap items-center gap-x-6 pt-10 text-muted-foreground">
              {isSignedIn && (
                <>
                  {credits}
                  <Link href="/account" onClick={onClose} className="py-2">
                    Account
                  </Link>
                  <Link href="/history" onClick={onClose} className="py-2">
                    Studio History
                  </Link>
                  <button type="button" onClick={onSignOut}>
                    Sign out
                  </button>
                </>
              )}
              <Link href="/about" onClick={onClose} className="py-2">
                About
              </Link>
              <Link href="/privacypolicy" onClick={onClose} className="py-2">
                Privacy
              </Link>
              <ThemeMenu />
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

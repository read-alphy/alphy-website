'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'

import { AppSidebar } from '@/components/shell/AppSidebar'
import { MobileHeader } from '@/components/shell/MobileHeader'

const LazyCommandPalette = dynamic(
  () => import('@/components/command-palette/CommandPalette').then((m) => m.CommandPalette),
  { ssr: false },
)

const PREFETCH_ROUTES = [
  '/',
  '/explore',
  '/submit',
  '/myhub',
  '/history',
  '/plans',
  '/arc/createArc',
] as const

type IdleCallbackWindow = Window & {
  requestIdleCallback?: (callback: IdleRequestCallback, options?: IdleRequestOptions) => number
  cancelIdleCallback?: (handle: number) => void
}

function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
      target.isContentEditable ||
      Boolean(target.closest('[contenteditable="true"]')))
  )
}

export interface AppShellProps {
  children: React.ReactNode
}

export function AppShell({ children }: AppShellProps) {
  const router = useRouter()
  const [commandPaletteOpen, setCommandPaletteOpen] = React.useState(false)
  const [paletteMounted, setPaletteMounted] = React.useState(false)

  const openCommandPalette = React.useCallback(() => {
    setPaletteMounted(true)
    setCommandPaletteOpen(true)
  }, [])

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteMounted(true)
        setCommandPaletteOpen((prev) => !prev)
      } else if (
        e.key === '/' &&
        !commandPaletteOpen &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !isEditableTarget(e.target)
      ) {
        e.preventDefault()
        setPaletteMounted(true)
        setCommandPaletteOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [commandPaletteOpen])

  React.useEffect(() => {
    const idleWindow: IdleCallbackWindow = window
    const staggerTimers: number[] = []
    let idleHandle: number | null = null
    let fallbackTimer: number | null = null

    const warmUp = () => {
      void import('@/components/command-palette/CommandPalette')
      setPaletteMounted(true)
      PREFETCH_ROUTES.forEach((route, index) => {
        const timer = window.setTimeout(() => {
          router.prefetch(route)
        }, index * 60)
        staggerTimers.push(timer)
      })
    }

    if (typeof idleWindow.requestIdleCallback === 'function') {
      idleHandle = idleWindow.requestIdleCallback(warmUp)
    } else {
      fallbackTimer = window.setTimeout(warmUp, 200)
    }

    return () => {
      if (idleHandle !== null && typeof idleWindow.cancelIdleCallback === 'function') {
        idleWindow.cancelIdleCallback(idleHandle)
      }
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer)
      }
      staggerTimers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [router])

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[110] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>

      <div className="flex min-h-dvh bg-background text-foreground">
        <AppSidebar onOpenCommandPalette={openCommandPalette} />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileHeader onOpenCommandPalette={openCommandPalette} />
          <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
            {children}
          </main>
        </div>
      </div>

      {paletteMounted && (
        <LazyCommandPalette open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen} />
      )}
    </>
  )
}

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'

import { AppSidebar, MobileHeader } from '@/components/shell/AppSidebar'

const LazyCommandPalette = dynamic(
  () => import('@/components/command-palette/CommandPalette').then((m) => m.CommandPalette),
  { ssr: false },
)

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
  const [commandPaletteOpen, setCommandPaletteOpen] = React.useState(false)
  const [paletteMounted, setPaletteMounted] = React.useState(false)
  const openRef = React.useRef(commandPaletteOpen)
  openRef.current = commandPaletteOpen

  const preloadCommandPalette = React.useCallback(() => {
    setPaletteMounted(true)
  }, [])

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
        !openRef.current &&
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
  }, [])

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[110] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>

      <div className="flex min-h-dvh bg-background text-foreground">
        <AppSidebar
          onOpenCommandPalette={openCommandPalette}
          onPreloadCommandPalette={preloadCommandPalette}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileHeader
            onOpenCommandPalette={openCommandPalette}
            onPreloadCommandPalette={preloadCommandPalette}
          />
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

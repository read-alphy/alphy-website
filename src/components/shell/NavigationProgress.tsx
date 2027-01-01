'use client'

import * as React from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

function NavigationProgressInner() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [phase, setPhase] = React.useState<'idle' | 'active' | 'finishing'>('idle')
  const showTimerRef = React.useRef<number | null>(null)
  const hideTimerRef = React.useRef<number | null>(null)
  const safetyTimerRef = React.useRef<number | null>(null)

  const clearTimers = React.useCallback(() => {
    if (showTimerRef.current !== null) {
      window.clearTimeout(showTimerRef.current)
      showTimerRef.current = null
    }
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current)
      hideTimerRef.current = null
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current)
      safetyTimerRef.current = null
    }
  }, [])

  // Complete progress bar whenever the route changes.
  const routeKey = `${pathname}?${searchParams.toString()}`
  const prevRouteRef = React.useRef(routeKey)
  React.useEffect(() => {
    if (prevRouteRef.current === routeKey) return
    prevRouteRef.current = routeKey
    clearTimers()
    setPhase((prev) => {
      if (prev === 'idle') return 'idle'
      hideTimerRef.current = window.setTimeout(() => setPhase('idle'), 180)
      return 'finishing'
    })
  }, [routeKey, clearTimers])

  React.useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return
      }
      const target = event.target as HTMLElement | null
      const anchor = target?.closest<HTMLAnchorElement>('a[href]')
      if (!anchor) return
      if (anchor.target && anchor.target !== '_self') return
      if (anchor.hasAttribute('download')) return

      const rawHref = anchor.getAttribute('href')
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:')) return

      let dest: URL
      try {
        dest = new URL(anchor.href, window.location.href)
      } catch {
        return
      }
      if (dest.origin !== window.location.origin) return
      if (dest.pathname === window.location.pathname && dest.search === window.location.search) {
        return
      }

      clearTimers()
      // Only show the indicator if navigation takes >90ms, so instant transitions stay calm.
      showTimerRef.current = window.setTimeout(() => {
        setPhase('active')
        safetyTimerRef.current = window.setTimeout(() => setPhase('idle'), 10_000)
      }, 90)
    }

    document.addEventListener('click', onClick, true)
    return () => {
      document.removeEventListener('click', onClick, true)
      clearTimers()
    }
  }, [clearTimers])

  if (phase === 'idle') return null

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[120] h-[2px] overflow-hidden"
    >
      <div
        className={
          phase === 'finishing'
            ? 'h-full w-full origin-left scale-x-100 bg-primary opacity-0 transition-[transform,opacity] duration-150 ease-out'
            : 'nav-progress-bar h-full w-full origin-left bg-primary opacity-100'
        }
      />
    </div>
  )
}

export function NavigationProgress() {
  return (
    <React.Suspense fallback={null}>
      <NavigationProgressInner />
    </React.Suspense>
  )
}

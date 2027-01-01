'use client'

import * as React from 'react'
import Link, { type LinkProps } from 'next/link'

const prefetchedHrefs = new Set<string>()

export type IntentLinkProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> &
  Omit<LinkProps, 'prefetch'> & {
    children?: React.ReactNode
    intentDelayMs?: number
  }

/**
 * Full-prefetches dynamic App Router routes only on genuine hover/focus/press intent
 * (Next.js defaults to skipping dynamic page payloads unless `prefetch={true}`).
 */
export function IntentLink({
  href,
  intentDelayMs = 55,
  onPointerEnter,
  onPointerLeave,
  onPointerDown,
  onFocus,
  ...props
}: IntentLinkProps) {
  const key = typeof href === 'string' ? href : `${href.pathname ?? ''}${href.search ?? ''}`
  const [armed, setArmed] = React.useState(() => prefetchedHrefs.has(key))
  const timerRef = React.useRef<number | null>(null)

  const clearTimer = React.useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  React.useEffect(() => clearTimer, [clearTimer])

  const armNow = React.useCallback(() => {
    clearTimer()
    if (!prefetchedHrefs.has(key)) {
      if (prefetchedHrefs.size >= 200) {
        const oldest = prefetchedHrefs.values().next().value
        if (oldest !== undefined) prefetchedHrefs.delete(oldest)
      }
      prefetchedHrefs.add(key)
    }
    setArmed(true)
  }, [clearTimer, key])

  return (
    <Link
      {...props}
      href={href}
      prefetch={armed ? true : false}
      onPointerEnter={(e) => {
        onPointerEnter?.(e)
        if (!armed && e.pointerType !== 'touch') {
          clearTimer()
          timerRef.current = window.setTimeout(armNow, intentDelayMs)
        }
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e)
        clearTimer()
      }}
      onPointerDown={(e) => {
        onPointerDown?.(e)
        if (!armed) armNow()
      }}
      onFocus={(e) => {
        onFocus?.(e)
        if (!armed) armNow()
      }}
    />
  )
}

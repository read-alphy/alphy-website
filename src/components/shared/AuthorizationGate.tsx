import * as React from 'react'
import Link from 'next/link'

import { Button } from '@/components/ui/button'

export interface AuthorizationGateProps {
  title?: string
  description?: string
  nextPath?: string
  mode?: 'auth-required' | 'forbidden'
}

function sanitizeNextPath(raw?: string): string | null {
  if (!raw) {
    return null
  }
  const trimmed = raw.trim()
  if (
    !trimmed ||
    /[\r\n\t]/.test(trimmed) ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.startsWith('/u/login') ||
    trimmed.startsWith('/u/register')
  ) {
    return null
  }
  return trimmed
}

export function AuthorizationGate({
  title,
  description,
  nextPath,
  mode = 'auth-required',
}: AuthorizationGateProps) {
  const safeNext = sanitizeNextPath(nextPath)
  const query = safeNext ? `?next=${encodeURIComponent(safeNext)}` : ''
  const loginHref = `/u/login${query}`
  const registerHref = `/u/register${query}`

  const isForbidden = mode === 'forbidden'
  const resolvedTitle =
    title ?? (isForbidden ? 'Access restricted' : 'Sign in to continue')
  const resolvedDescription =
    description ??
    (isForbidden
      ? 'This item is private or belongs to another account.'
      : 'Sign in to view your library, private uploads, and Arcs.')

  return (
    <div className="mx-auto w-full max-w-2xl rounded-xl bg-secondary px-6 py-8 sm:p-12">
      <h2 className="h-sec">{resolvedTitle}</h2>
      <p className="mt-2 max-w-[48ch] text-muted-foreground">{resolvedDescription}</p>
      <div className="mt-8 flex flex-wrap items-center gap-2.5">
        {isForbidden ? (
          <>
            <Button asChild>
              <Link href="/">Go to Discover</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={loginHref}>Switch account</Link>
            </Button>
          </>
        ) : (
          <>
            <Button asChild>
              <Link href={loginHref}>Sign in</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={registerHref}>Create account</Link>
            </Button>
          </>
        )}
      </div>
    </div>
  )
}

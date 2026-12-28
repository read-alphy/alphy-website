import * as React from 'react'
import Link from 'next/link'
import { Lock, ShieldAlert } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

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
    <Card className="mx-auto max-w-lg border-border/80 bg-card">
      <CardContent className="flex flex-col items-center gap-4 px-6 py-10 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
          {isForbidden ? (
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Lock className="h-5 w-5" aria-hidden="true" />
          )}
        </div>
        <div className="space-y-1.5">
          <h2 className="font-serif text-xl font-semibold tracking-tight text-foreground">
            {resolvedTitle}
          </h2>
          <p className="max-w-[44ch] text-sm leading-relaxed text-muted-foreground">
            {resolvedDescription}
          </p>
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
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
      </CardContent>
    </Card>
  )
}

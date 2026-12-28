'use client'

import * as React from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'

const AUTH_ERRORS: Record<string, string> = {
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/user-not-found': 'No account found with that email address.',
  'auth/email-already-in-use': 'An account with this email already exists.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/weak-password': 'Choose a stronger password (at least 8 characters).',
  'auth/expired-action-code': 'This reset link has expired. Request a new one.',
  'auth/invalid-action-code': 'This reset link is invalid or has already been used.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/popup-blocked': 'Allow pop-ups and try again.',
  'auth/popup-closed-by-user': 'Sign-in window was closed before completing.',
  'auth/cancelled-popup-request': 'Sign-in window was closed before completing.',
  'auth/account-exists-with-different-credential':
    'An account already exists with this email using another sign-in method.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
}

export function mapAuthError(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = String((err as { code?: unknown }).code)
    if (Object.hasOwn(AUTH_ERRORS, code)) return AUTH_ERRORS[code]
    if (code.startsWith('auth/')) return 'Could not sign in. Try again.'
  }
  return err instanceof Error && err.message ? err.message : 'Authentication failed. Try again.'
}

export function getSafeNextPath(raw: string | null, fallback = '/myhub'): string {
  const t = raw?.trim()
  if (
    !t ||
    /[\r\n\t]/.test(t) ||
    !t.startsWith('/') ||
    t.startsWith('//') ||
    t.startsWith('/\\') ||
    t.startsWith('/u/login') ||
    t.startsWith('/u/register')
  ) {
    return fallback
  }
  return t
}

export function useResendVerification() {
  const { resendVerification } = useAuth()
  const { toast } = useToast()
  const [resending, setResending] = React.useState(false)

  const resend = async () => {
    setResending(true)
    try {
      await resendVerification()
      toast({
        title: 'Verification email sent',
        description: 'Check your inbox and spam folder.',
        variant: 'success',
      })
    } catch (err) {
      toast({ title: 'Could not resend email', description: mapAuthError(err), variant: 'destructive' })
    } finally {
      setResending(false)
    }
  }

  return { resending, resend }
}

export function AuthAlert({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  )
}

export function AuthField({
  id,
  label,
  labelRight,
  error,
  children,
}: {
  id: string
  label: string
  labelRight?: React.ReactNode
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        {labelRight}
      </div>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

export function SocialAuthButtons({
  onError,
  onBeforeStart,
  onBusyChange,
  disabled = false,
}: {
  onError: (msg: string) => void
  onBeforeStart?: () => void
  onBusyChange?: (busy: boolean) => void
  disabled?: boolean
}) {
  const { loginWithGoogle, loginWithTwitter } = useAuth()
  const [loading, setLoading] = React.useState<'google' | 'twitter' | null>(null)

  const handleSelect = async (provider: 'google' | 'twitter') => {
    onBeforeStart?.()
    setLoading(provider)
    onBusyChange?.(true)
    try {
      await (provider === 'google' ? loginWithGoogle() : loginWithTwitter())
    } catch (err) {
      onError(mapAuthError(err))
    } finally {
      setLoading(null)
      onBusyChange?.(false)
    }
  }

  const isDisabled = disabled || loading !== null
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        <Button
          type="button"
          variant="outline"
          onClick={() => void handleSelect('google')}
          disabled={isDisabled}
        >
          {loading === 'google' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.69 4.35-5.27 4.35-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.44l2.53-2.44C16.79 4.1 14.69 3.2 12.17 3.2 7.1 3.2 3 7.3 3 12.5s4.1 9.3 9.17 9.3c5.29 0 8.81-3.72 8.81-8.97 0-.6-.06-1.15-.17-1.73z"
              />
            </svg>
          )}
          Google
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => void handleSelect('twitter')}
          disabled={isDisabled}
        >
          {loading === 'twitter' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
          )}
          <span className="sr-only">X</span>
        </Button>
      </div>
      <div className="relative flex items-center">
        <Separator className="flex-1" />
        <span className="px-3 text-xs uppercase tracking-wider text-muted-foreground">or</span>
        <Separator className="flex-1" />
      </div>
    </>
  )
}

export interface AuthFrameProps {
  title: string
  description?: React.ReactNode
  icon?: React.ReactNode
  footer?: React.ReactNode
  maxWidthClass?: string
  children: React.ReactNode
}

export function AuthFrame({
  title,
  description,
  icon,
  footer,
  maxWidthClass = 'max-w-md',
  children,
}: AuthFrameProps) {
  return (
    <div
      className={cn(
        'mx-auto flex min-h-[75svh] w-full flex-col justify-center px-6 py-8 sm:py-14',
        '[overflow-wrap:anywhere] [&_input]:h-11 [&_input]:bg-card [&_input]:text-base [&_button]:min-h-11',
        maxWidthClass,
      )}
    >
      <header className="mb-7 space-y-2">
        {icon && <div className="mb-4 text-primary">{icon}</div>}
        <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
        {description && <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </header>
      <div className="space-y-5">{children}</div>
      {footer && (
        <div className="mt-7 border-t pt-5 text-center text-sm text-muted-foreground">{footer}</div>
      )}
    </div>
  )
}

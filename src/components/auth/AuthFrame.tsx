'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Compass,
  FolderPlus,
  Loader2,
  MailCheck,
  Upload,
} from 'lucide-react'

import { ChatGPTButton } from '@/components/auth/ChatGPTButton'
import { BrandTile } from '@/components/shell/BrandLogo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { saveUserMetadata } from '@/lib/api/endpoints'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim())
}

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
    t.startsWith('/u/chatgpt') ||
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
      className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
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
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

export function SocialAuthButtons({
  destination,
  onError,
  onBeforeStart,
  onBusyChange,
  disabled = false,
}: {
  destination: string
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
      <ChatGPTButton
        destination={destination}
        disabled={isDisabled}
        onBusy={onBusyChange}
        onStart={onBeforeStart}
        onError={onError}
      />
      <div className="relative flex items-center">
        <Separator className="flex-1" />
        <span className="px-3 text-sm text-muted-foreground">or</span>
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
        '[overflow-wrap:anywhere] [&_button]:min-h-11 [&_input]:h-11 [&_input]:text-base',
        maxWidthClass,
      )}
    >
      <header className="mb-7 space-y-2">
        <div className="mb-6 text-primary">{icon ?? <BrandTile />}</div>
        <h1 className="h-page">{title}</h1>
        {description && <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </header>
      <div className="space-y-5">{children}</div>
      {footer && (
        <div className="mt-7 border-t pt-5 text-center text-sm text-muted-foreground">{footer}</div>
      )}
    </div>
  )
}

export function LoginClient() {
  const router = useRouter()
  const rawNext = useSearchParams().get('next')
  const safeNext = getSafeNextPath(rawNext)
  const { user, unverifiedUser, isAuthReady, loginWithEmail } = useAuth()
  const { resending, resend } = useResendVerification()

  const emailRef = React.useRef<HTMLInputElement>(null)
  const passwordRef = React.useRef<HTMLInputElement>(null)

  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [errors, setErrors] = React.useState<{ email?: string; password?: string }>({})
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [needsVerification, setNeedsVerification] = React.useState(false)
  const [socialBusy, setSocialBusy] = React.useState(false)

  React.useEffect(() => {
    if (isAuthReady && user) router.replace(safeNext)
  }, [isAuthReady, user, router, safeNext])

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const nextErrors: { email?: string; password?: string } = {}
    const trimmedEmail = email.trim()
    if (!isValidEmail(trimmedEmail)) nextErrors.email = 'Enter a valid email address.'
    if (!password) nextErrors.password = 'Enter your password.'

    if (nextErrors.email || nextErrors.password) {
      setErrors(nextErrors)
      if (nextErrors.email) emailRef.current?.focus()
      else if (nextErrors.password) passwordRef.current?.focus()
      return
    }

    setErrors({})
    setSubmitError(null)
    setNeedsVerification(false)
    setIsSubmitting(true)
    try {
      if ((await loginWithEmail(trimmedEmail, password)) === 'verification-required') {
        setNeedsVerification(true)
      }
    } catch (err) {
      setSubmitError(mapAuthError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  const busy = Boolean(user) || isSubmitting || socialBusy
  const registerHref = rawNext ? `/u/register?next=${encodeURIComponent(safeNext)}` : '/u/register'

  return (
    <AuthFrame
      title="Sign in"
      footer={
        <>
          New to Alphy?&nbsp;
          <Link
            href={registerHref}
            className="text-foreground underline-offset-4 hover:text-primary hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      {(needsVerification || Boolean(unverifiedUser)) && (
        <div
          role="status"
          className="space-y-2.5 rounded-xl bg-secondary p-5 text-sm"
        >
          <div className="flex items-start gap-2.5">
            <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="space-y-1">
              <p className="leading-snug">Verify your email to continue</p>
              <p className="text-sm text-muted-foreground">
                Open the link sent to{' '}
                <span className="text-foreground">
                  {unverifiedUser?.email || 'your email address'}
                </span>
                , then sign in again.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void resend()}
            disabled={resending}
          >
            {resending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Resend verification email
          </Button>
        </div>
      )}

      <AuthAlert message={submitError} />
      <SocialAuthButtons
        destination={safeNext}
        disabled={busy}
        onBeforeStart={() => {
          setSubmitError(null)
          setNeedsVerification(false)
        }}
        onBusyChange={setSocialBusy}
        onError={setSubmitError}
      />

      <form onSubmit={(e) => void onSubmit(e)} className="space-y-4" noValidate>
        <AuthField id="login-email" label="Email" error={errors.email}>
          <Input
            ref={emailRef}
            id="login-email"
            aria-describedby={errors.email ? 'login-email-error' : undefined}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            disabled={busy}
            aria-invalid={Boolean(errors.email)}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }))
            }}
          />
        </AuthField>
        <AuthField
          id="login-password"
          label="Password"
          error={errors.password}
          labelRight={
            <Link
              href="/u/resetpassword"
              className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Forgot password?
            </Link>
          }
        >
          <Input
            ref={passwordRef}
            id="login-password"
            aria-describedby={errors.password ? 'login-password-error' : undefined}
            type="password"
            autoComplete="current-password"
            disabled={busy}
            aria-invalid={Boolean(errors.password)}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }))
            }}
          />
        </AuthField>
        <Button type="submit" className="w-full" disabled={busy}>
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Sign in
        </Button>
      </form>
    </AuthFrame>
  )
}

export function RegisterClient() {
  const router = useRouter()
  const rawNext = useSearchParams().get('next')
  const safeNext = getSafeNextPath(rawNext)
  const destination = getSafeNextPath(rawNext, '/u/welcome')
  const { user, isAuthReady, registerWithEmail } = useAuth()
  const { resending, resend } = useResendVerification()

  const emailRef = React.useRef<HTMLInputElement>(null)
  const passwordRef = React.useRef<HTMLInputElement>(null)
  const confirmRef = React.useRef<HTMLInputElement>(null)

  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [confirmPassword, setConfirmPassword] = React.useState('')
  const [errors, setErrors] = React.useState<{
    email?: string
    password?: string
    confirmPassword?: string
  }>({})
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [registeredEmail, setRegisteredEmail] = React.useState<string | null>(null)
  const [socialBusy, setSocialBusy] = React.useState(false)

  React.useEffect(() => {
    if (isAuthReady && user) router.replace(destination)
  }, [isAuthReady, user, router, destination])

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const nextErrors: { email?: string; password?: string; confirmPassword?: string } = {}
    const trimmedEmail = email.trim()

    if (!isValidEmail(trimmedEmail)) nextErrors.email = 'Enter a valid email address.'
    if (password.length < 8) nextErrors.password = 'Password must be at least 8 characters.'
    if (!confirmPassword) nextErrors.confirmPassword = 'Confirm your password.'
    else if (password !== confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.'

    if (nextErrors.email || nextErrors.password || nextErrors.confirmPassword) {
      setErrors(nextErrors)
      if (nextErrors.email) emailRef.current?.focus()
      else if (nextErrors.password) passwordRef.current?.focus()
      else if (nextErrors.confirmPassword) confirmRef.current?.focus()
      return
    }

    setErrors({})
    setSubmitError(null)
    setIsSubmitting(true)
    try {
      await registerWithEmail(trimmedEmail, password)
      setRegisteredEmail(trimmedEmail)
    } catch (err) {
      setSubmitError(mapAuthError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  const loginHref = rawNext ? `/u/login?next=${encodeURIComponent(safeNext)}` : '/u/login'

  if (registeredEmail) {
    return (
      <AuthFrame
        title="Check your inbox"
        icon={<CheckCircle2 className="h-5 w-5" />}
        description={
          <>
            We sent a verification link to{' '}
            <span className="text-foreground">{registeredEmail}</span>. Open it to activate
            your account.
          </>
        }
      >
        <div className="flex flex-col gap-2.5">
          <Button type="button" variant="outline" onClick={() => void resend()} disabled={resending}>
            {resending && <Loader2 className="h-4 w-4 animate-spin" />}
            Resend verification email
          </Button>
          <Button asChild>
            <Link href={loginHref}>Continue to sign in</Link>
          </Button>
        </div>
      </AuthFrame>
    )
  }

  const busy = Boolean(user) || isSubmitting || socialBusy

  return (
    <AuthFrame
      title="Create account"
      footer={
        <>
          Already have an account?&nbsp;
          <Link
            href={loginHref}
            className="text-foreground underline-offset-4 hover:text-primary hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <AuthAlert message={submitError} />
      <SocialAuthButtons
        destination={destination}
        disabled={busy}
        onBeforeStart={() => setSubmitError(null)}
        onBusyChange={setSocialBusy}
        onError={setSubmitError}
      />

      <form onSubmit={(e) => void onSubmit(e)} className="space-y-4" noValidate>
        <AuthField id="register-email" label="Email" error={errors.email}>
          <Input
            ref={emailRef}
            id="register-email"
            aria-describedby={errors.email ? 'register-email-error' : undefined}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            disabled={busy}
            aria-invalid={Boolean(errors.email)}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }))
            }}
          />
        </AuthField>
        <AuthField id="register-password" label="Password" error={errors.password}>
          <Input
            ref={passwordRef}
            id="register-password"
            aria-describedby={errors.password ? 'register-password-error' : undefined}
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            disabled={busy}
            aria-invalid={Boolean(errors.password)}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }))
            }}
          />
        </AuthField>
        <AuthField
          id="register-confirm-password"
          label="Confirm password"
          error={errors.confirmPassword}
        >
          <Input
            ref={confirmRef}
            id="register-confirm-password"
            aria-describedby={errors.confirmPassword ? 'register-confirm-password-error' : undefined}
            type="password"
            autoComplete="new-password"
            disabled={busy}
            aria-invalid={Boolean(errors.confirmPassword)}
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value)
              if (errors.confirmPassword) {
                setErrors((prev) => ({ ...prev, confirmPassword: undefined }))
              }
            }}
          />
        </AuthField>
        <Button type="submit" className="w-full" disabled={busy}>
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Create account
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        By continuing, you agree to the{' '}
        <Link href="/privacypolicy" className="underline underline-offset-4 hover:text-foreground">
          Privacy Policy
        </Link>
        .
      </p>
    </AuthFrame>
  )
}

export function ResetPasswordClient() {
  const oobCode = useSearchParams().get('oobCode')
  const { resetPassword, confirmReset } = useAuth()

  const requestEmailRef = React.useRef<HTMLInputElement>(null)
  const newPasswordRef = React.useRef<HTMLInputElement>(null)
  const confirmPasswordRef = React.useRef<HTMLInputElement>(null)

  const [email, setEmail] = React.useState('')
  const [emailError, setEmailError] = React.useState<string | undefined>(undefined)
  const [password, setPassword] = React.useState('')
  const [confirmPassword, setConfirmPassword] = React.useState('')
  const [confirmErrors, setConfirmErrors] = React.useState<{
    password?: string
    confirmPassword?: string
  }>({})
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [sentEmail, setSentEmail] = React.useState<string | null>(null)
  const [resetComplete, setResetComplete] = React.useState(false)

  const onRequestReset = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const trimmedEmail = email.trim()
    if (!isValidEmail(trimmedEmail)) {
      setEmailError('Enter a valid email address.')
      requestEmailRef.current?.focus()
      return
    }
    setEmailError(undefined)
    setSubmitError(null)
    setIsSubmitting(true)
    try {
      await resetPassword(trimmedEmail)
      setSentEmail(trimmedEmail)
    } catch (err) {
      setSubmitError(mapAuthError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  const onConfirmReset = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!oobCode) return
    const nextErrors: { password?: string; confirmPassword?: string } = {}
    if (password.length < 8) nextErrors.password = 'Password must be at least 8 characters.'
    if (!confirmPassword) nextErrors.confirmPassword = 'Confirm your new password.'
    else if (password !== confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.'

    if (nextErrors.password || nextErrors.confirmPassword) {
      setConfirmErrors(nextErrors)
      if (nextErrors.password) newPasswordRef.current?.focus()
      else if (nextErrors.confirmPassword) confirmPasswordRef.current?.focus()
      return
    }

    setConfirmErrors({})
    setSubmitError(null)
    setIsSubmitting(true)
    try {
      await confirmReset(oobCode, password)
      setResetComplete(true)
    } catch (err) {
      setSubmitError(mapAuthError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (oobCode) {
    if (resetComplete) {
      return (
        <AuthFrame
          title="Password updated"
          description="Sign in with your new password."
          icon={<CheckCircle2 className="h-5 w-5" />}
        >
          <Button asChild className="w-full">
            <Link href="/u/login">Sign in</Link>
          </Button>
        </AuthFrame>
      )
    }

    return (
      <AuthFrame
        title="Choose a new password"
        description="At least 8 characters."
        footer={
          <Link
            href="/u/resetpassword"
            className="underline-offset-4 hover:text-foreground hover:underline"
          >
            Request a new reset link
          </Link>
        }
      >
        <AuthAlert message={submitError} />
        <form onSubmit={(e) => void onConfirmReset(e)} className="space-y-4" noValidate>
          <AuthField id="reset-new-password" label="New password" error={confirmErrors.password}>
            <Input
              ref={newPasswordRef}
              id="reset-new-password"
              aria-describedby={confirmErrors.password ? 'reset-new-password-error' : undefined}
              type="password"
              autoComplete="new-password"
              disabled={isSubmitting}
              aria-invalid={Boolean(confirmErrors.password)}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                if (confirmErrors.password) {
                  setConfirmErrors((prev) => ({ ...prev, password: undefined }))
                }
              }}
            />
          </AuthField>
          <AuthField
            id="reset-confirm-password"
            label="Confirm new password"
            error={confirmErrors.confirmPassword}
          >
            <Input
              ref={confirmPasswordRef}
              id="reset-confirm-password"
              aria-describedby={
                confirmErrors.confirmPassword ? 'reset-confirm-password-error' : undefined
              }
              type="password"
              autoComplete="new-password"
              disabled={isSubmitting}
              aria-invalid={Boolean(confirmErrors.confirmPassword)}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value)
                if (confirmErrors.confirmPassword) {
                  setConfirmErrors((prev) => ({ ...prev, confirmPassword: undefined }))
                }
              }}
            />
          </AuthField>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Update password
          </Button>
        </form>
      </AuthFrame>
    )
  }

  if (sentEmail) {
    return (
      <AuthFrame
        title="Reset link sent"
        icon={<CheckCircle2 className="h-5 w-5" />}
        description={
          <>
            If an account exists for <span className="text-foreground">{sentEmail}</span>, a
            reset email is on its way.
          </>
        }
      >
        <div className="flex flex-col gap-2.5">
          <Button asChild>
            <Link href="/u/login">Back to sign in</Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setSentEmail(null)
              setSubmitError(null)
            }}
          >
            Try a different email
          </Button>
        </div>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame
      title="Reset password"
      footer={
        <Link href="/u/login" className="underline-offset-4 hover:text-foreground hover:underline">
          Back to sign in
        </Link>
      }
    >
      <AuthAlert message={submitError} />
      <form onSubmit={(e) => void onRequestReset(e)} className="space-y-4" noValidate>
        <AuthField id="reset-email" label="Email" error={emailError}>
          <Input
            ref={requestEmailRef}
            id="reset-email"
            aria-describedby={emailError ? 'reset-email-error' : undefined}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            disabled={isSubmitting}
            aria-invalid={Boolean(emailError)}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (emailError) setEmailError(undefined)
            }}
          />
        </AuthField>
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Send reset link
        </Button>
      </form>
    </AuthFrame>
  )
}

const ONBOARDING_STEPS = [
  {
    title: 'Explore archive',
    description: 'Find a talk, a podcast or a specific moment.',
    href: '/explore',
    icon: Compass,
  },
  {
    title: 'Submit link or audio',
    description: 'Get a transcript and a summary.',
    href: '/submit',
    icon: Upload,
  },
  {
    title: 'Create an Arc',
    description: 'Group recordings and ask questions about them together.',
    href: '/arc/createArc',
    icon: FolderPlus,
  },
] as const

export function WelcomeClient() {
  const router = useRouter()
  const { user } = useAuth()

  const dismissWelcome = () => {
    if (user) void saveUserMetadata({ show_welcome_form: 'false' }).catch(() => undefined)
  }

  const handleContinue = () => {
    dismissWelcome()
    router.push('/')
  }

  return (
    <AuthFrame
      title="Welcome to Alphy"
      maxWidthClass="max-w-xl"
      footer={
        <Button type="button" className="w-full" onClick={handleContinue}>
          Continue to Alphy
          <ArrowRight className="h-4 w-4" />
        </Button>
      }
    >
      <div className="divide-y border-t">
        {ONBOARDING_STEPS.map(({ title, description, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={dismissWelcome}
            className="group flex items-start gap-3.5 py-5 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="mt-0.5 rounded-lg bg-primary/10 p-2 text-primary">
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-sm text-foreground group-hover:text-primary">{title}</p>
              <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
            </div>
            <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>
        ))}
      </div>
    </AuthFrame>
  )
}

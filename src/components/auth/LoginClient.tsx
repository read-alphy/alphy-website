'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, MailCheck } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import {
  AuthAlert,
  AuthField,
  AuthFrame,
  SocialAuthButtons,
  getSafeNextPath,
  mapAuthError,
  useResendVerification,
} from '@/components/auth/AuthFrame'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/providers/auth-provider'

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
})

export function LoginClient() {
  const router = useRouter()
  const rawNext = useSearchParams().get('next')
  const safeNext = getSafeNextPath(rawNext)
  const { user, unverifiedUser, isAuthReady, loginWithEmail } = useAuth()
  const { resending, resend } = useResendVerification()

  const [submitError, setSubmitError] = useState<string | null>(null)
  const [needsVerification, setNeedsVerification] = useState(false)
  const [socialBusy, setSocialBusy] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  useEffect(() => {
    if (isAuthReady && user) router.replace(safeNext)
  }, [isAuthReady, user, router, safeNext])

  const onSubmit = async ({ email, password }: z.infer<typeof loginSchema>) => {
    setSubmitError(null)
    setNeedsVerification(false)
    try {
      if ((await loginWithEmail(email, password)) === 'verification-required') {
        setNeedsVerification(true)
        return
      }
    } catch (err) {
      setSubmitError(mapAuthError(err))
    }
  }

  const busy = !isAuthReady || Boolean(user) || isSubmitting || socialBusy
  const registerHref = rawNext ? `/u/register?next=${encodeURIComponent(safeNext)}` : '/u/register'

  return (
    <AuthFrame
      title="Sign in"
      footer={
        <>
          New to Alphy?&nbsp;
          <Link
            href={registerHref}
            className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      {(needsVerification || Boolean(unverifiedUser)) && (
        <div
          role="status"
          className="space-y-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm"
        >
          <div className="flex items-start gap-2.5">
            <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-1">
              <p className="font-medium leading-snug">Verify your email to continue</p>
              <p className="text-xs text-muted-foreground">
                Open the link sent to{' '}
                <span className="font-medium text-foreground">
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
        disabled={busy}
        onBeforeStart={() => {
          setSubmitError(null)
          setNeedsVerification(false)
        }}
        onBusyChange={setSocialBusy}
        onError={setSubmitError}
      />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <AuthField id="login-email" label="Email" error={errors.email?.message}>
          <Input
            id="login-email"
            aria-describedby={errors.email ? 'login-email-error' : undefined}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            disabled={busy}
            aria-invalid={Boolean(errors.email)}
            {...register('email')}
          />
        </AuthField>
        <AuthField
          id="login-password"
          label="Password"
          error={errors.password?.message}
          labelRight={
            <Link
              href="/u/resetpassword"
              className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Forgot password?
            </Link>
          }
        >
          <Input
            id="login-password"
            aria-describedby={errors.password ? 'login-password-error' : undefined}
            type="password"
            autoComplete="current-password"
            disabled={busy}
            aria-invalid={Boolean(errors.password)}
            {...register('password')}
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

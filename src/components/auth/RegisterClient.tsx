'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { CheckCircle2, Loader2 } from 'lucide-react'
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

const registerSchema = z
  .object({
    email: z.string().trim().email('Enter a valid email address.'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirmPassword: z.string().min(1, 'Confirm your password.'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  })

export function RegisterClient() {
  const router = useRouter()
  const rawNext = useSearchParams().get('next')
  const safeNext = getSafeNextPath(rawNext)
  const destination = getSafeNextPath(rawNext, '/u/welcome')
  const { user, isAuthReady, registerWithEmail } = useAuth()
  const { resending, resend } = useResendVerification()

  const [submitError, setSubmitError] = useState<string | null>(null)
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null)
  const [socialBusy, setSocialBusy] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', password: '', confirmPassword: '' },
  })

  useEffect(() => {
    if (isAuthReady && user) router.replace(destination)
  }, [isAuthReady, user, router, destination])

  const onSubmit = async ({ email, password }: z.infer<typeof registerSchema>) => {
    setSubmitError(null)
    try {
      await registerWithEmail(email, password)
      setRegisteredEmail(email)
    } catch (err) {
      setSubmitError(mapAuthError(err))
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
            <span className="font-medium text-foreground">{registeredEmail}</span>. Open it to activate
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

  const busy = !isAuthReady || Boolean(user) || isSubmitting || socialBusy

  return (
    <AuthFrame
      title="Create account"
      footer={
        <>
          Already have an account?&nbsp;
          <Link
            href={loginHref}
            className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <AuthAlert message={submitError} />
      <SocialAuthButtons
        disabled={busy}
        onBeforeStart={() => setSubmitError(null)}
        onBusyChange={setSocialBusy}
        onError={setSubmitError}
      />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <AuthField id="register-email" label="Email" error={errors.email?.message}>
          <Input
            id="register-email"
            aria-describedby={errors.email ? 'register-email-error' : undefined}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            disabled={busy}
            aria-invalid={Boolean(errors.email)}
            {...register('email')}
          />
        </AuthField>
        <AuthField id="register-password" label="Password" error={errors.password?.message}>
          <Input
            id="register-password"
            aria-describedby={errors.password ? 'register-password-error' : undefined}
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            disabled={busy}
            aria-invalid={Boolean(errors.password)}
            {...register('password')}
          />
        </AuthField>
        <AuthField
          id="register-confirm-password"
          label="Confirm password"
          error={errors.confirmPassword?.message}
        >
          <Input
            id="register-confirm-password"
            aria-describedby={errors.confirmPassword ? 'register-confirm-password-error' : undefined}
            type="password"
            autoComplete="new-password"
            disabled={busy}
            aria-invalid={Boolean(errors.confirmPassword)}
            {...register('confirmPassword')}
          />
        </AuthField>
        <Button type="submit" className="w-full" disabled={busy}>
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Create account
        </Button>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        By continuing, you agree to the{' '}
        <Link href="/privacypolicy" className="underline underline-offset-4 hover:text-foreground">
          Privacy Policy
        </Link>
        .
      </p>
    </AuthFrame>
  )
}

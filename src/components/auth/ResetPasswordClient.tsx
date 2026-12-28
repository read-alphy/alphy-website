'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { AuthAlert, AuthField, AuthFrame, mapAuthError } from '@/components/auth/AuthFrame'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/providers/auth-provider'

const requestSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
})

const confirmSchema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  })

export function ResetPasswordClient() {
  const oobCode = useSearchParams().get('oobCode')
  const { resetPassword, confirmReset } = useAuth()

  const [submitError, setSubmitError] = useState<string | null>(null)
  const [sentEmail, setSentEmail] = useState<string | null>(null)
  const [resetComplete, setResetComplete] = useState(false)

  const requestForm = useForm<z.infer<typeof requestSchema>>({
    resolver: zodResolver(requestSchema),
    defaultValues: { email: '' },
  })
  const confirmForm = useForm<z.infer<typeof confirmSchema>>({
    resolver: zodResolver(confirmSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })

  const onRequestReset = async ({ email }: z.infer<typeof requestSchema>) => {
    setSubmitError(null)
    try {
      await resetPassword(email)
      setSentEmail(email)
    } catch (err) {
      setSubmitError(mapAuthError(err))
    }
  }

  const onConfirmReset = async ({ password }: z.infer<typeof confirmSchema>) => {
    if (!oobCode) return
    setSubmitError(null)
    try {
      await confirmReset(oobCode, password)
      setResetComplete(true)
    } catch (err) {
      setSubmitError(mapAuthError(err))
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

    const { errors, isSubmitting } = confirmForm.formState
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
        <form onSubmit={confirmForm.handleSubmit(onConfirmReset)} className="space-y-4" noValidate>
          <AuthField id="reset-new-password" label="New password" error={errors.password?.message}>
            <Input
              id="reset-new-password"
              aria-describedby={errors.password ? 'reset-new-password-error' : undefined}
              type="password"
              autoComplete="new-password"
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.password)}
              {...confirmForm.register('password')}
            />
          </AuthField>
          <AuthField
            id="reset-confirm-password"
            label="Confirm new password"
            error={errors.confirmPassword?.message}
          >
            <Input
              id="reset-confirm-password"
              aria-describedby={errors.confirmPassword ? 'reset-confirm-password-error' : undefined}
              type="password"
              autoComplete="new-password"
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.confirmPassword)}
              {...confirmForm.register('confirmPassword')}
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
            If an account exists for <span className="font-medium text-foreground">{sentEmail}</span>, a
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

  const { errors, isSubmitting } = requestForm.formState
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
      <form onSubmit={requestForm.handleSubmit(onRequestReset)} className="space-y-4" noValidate>
        <AuthField id="reset-email" label="Email" error={errors.email?.message}>
          <Input
            id="reset-email"
            aria-describedby={errors.email ? 'reset-email-error' : undefined}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.email)}
            {...requestForm.register('email')}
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

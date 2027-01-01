'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ExternalLink, KeyRound, Loader2, LogOut, Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'

import { AuthorizationGate } from '@/components/shared/AuthorizationGate'
import { Badge } from '@/components/ui/badge'
import { ChatGPTButton } from '@/components/auth/ChatGPTButton'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'

const STRIPE_PORTAL_URL = 'https://billing.stripe.com/p/login/bIYdTS2Qs9CscfuaEE'
const THEMES = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
] as const

export function AccountClient() {
  const router = useRouter()
  const {
    user,
    isAuthReady,
    credits,
    creditBreakdown,
    tier,
    customerId,
    canceledAtPeriodEnd,
    isStatusLoading,
    isStatusError,
    refreshCredits,
    logout,
  } = useAuth()
  const { toast } = useToast()
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await logout()
      router.push('/')
    } catch {
      toast({ title: 'Sign out failed', variant: 'destructive' })
      setSigningOut(false)
    }
  }

  const retryBalance = async () => {
    setRefreshing(true)
    const status = await refreshCredits(true)
    if (!status) toast({ title: 'Balance still unavailable. Try again later.', variant: 'destructive' })
    setRefreshing(false)
  }

  if (!isAuthReady) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10 sm:px-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-44 w-full rounded-xl" />
        <Skeleton className="h-36 w-full rounded-xl" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="page py-12 sm:py-20">
        <AuthorizationGate
          mode="auth-required"
          nextPath="/account"
          title="Sign in to view your account"
          description="Check your balance, manage billing and choose a theme."
        />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-3xl divide-y px-5 pb-20 pt-10 sm:px-8 sm:pb-32 sm:pt-16">
      <header className="space-y-2 pb-7">
        <h1 className="h-page">Account</h1>
        <p className="break-words text-sm text-muted-foreground">{user.email || user.displayName}</p>
      </header>

      <section className="space-y-6 py-9">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="h-sec">Credit balance</h2>
          {!isStatusError && !isStatusLoading && (
            <Badge variant="secondary" className="capitalize">
              {tier}
            </Badge>
          )}
          {canceledAtPeriodEnd && (
            <span className="text-sm text-muted-foreground">Ends after this billing period</span>
          )}
        </div>
        {isStatusLoading ? (
          <Skeleton className="h-20 rounded-lg" />
        ) : isStatusError ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
            Balance unavailable.
            <Button variant="outline" onClick={retryBalance} disabled={refreshing}>
              {refreshing && <Loader2 className="animate-spin" />}Try again
            </Button>
          </div>
        ) : (
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {[
              ['Total available', credits],
              ['Plan allowance', creditBreakdown.subscription],
              ['Top-up credits', creditBreakdown.topup],
            ].map(([label, value]) => (
              <div key={label} className="first:col-span-2 sm:first:col-span-1">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="mt-1 text-3xl tabular-nums">
                  {value.toLocaleString('en-US', { maximumFractionDigits: 1 })}{' '}
                  <span className="text-sm font-normal">min</span>
                </dd>
              </div>
            ))}
          </dl>
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button asChild className="min-h-11">
            <Link href="/plans">Add credits</Link>
          </Button>
          {(customerId || tier !== 'free') && (
            <Button asChild variant="outline" className="min-h-11">
              <a href={STRIPE_PORTAL_URL} target="_blank" rel="noopener noreferrer">
                Manage billing
                <ExternalLink />
              </a>
            </Button>
          )}
        </div>
      </section>

      <ChatGPTButton
        accountId={user.uid}
        destination="/account"
        onError={(message) => toast({ title: message, variant: 'destructive' })}
      />
      <fieldset className="pb-7">
        <legend className="float-left w-full h-sec pb-5 pt-9">Appearance</legend>
        <div className="clear-both grid grid-cols-3 gap-2">
          {THEMES.map(({ value, label, icon: Icon }) => (
            <label key={value} className="cursor-pointer">
              <input
                type="radio"
                name="appearance"
                value={value}
                checked={mounted && (theme ?? 'system') === value}
                onChange={() => setTheme(value)}
                className="peer sr-only"
              />
              <span className="flex min-h-11 flex-col items-center justify-center gap-2 rounded-lg border py-3 text-sm transition-colors hover:bg-muted peer-checked:border-primary peer-checked:bg-accent peer-checked:text-accent-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring sm:flex-row">
                <Icon className="h-4 w-4" />
                {label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <section className="space-y-5 py-9">
        <h2 className="h-sec">Security</h2>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="min-h-11">
            <Link href="/u/resetpassword">
              <KeyRound />
              Reset password
            </Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            onClick={handleSignOut}
            disabled={signingOut}
          >
            {signingOut ? <Loader2 className="animate-spin" /> : <LogOut />}Sign out
          </Button>
        </div>
      </section>
    </div>
  )
}

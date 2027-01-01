'use client'

import * as React from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { User } from 'firebase/auth'

import { getPaymentStatus } from '@/lib/api/endpoints'
import {
  AUTH_SESSION_HINT_KEY,
  getCachedFirebaseAuth,
  hasAuthSessionHint,
  loadFirebase,
} from '@/lib/firebase'
import { type UserStatus } from '@/types/api'

export interface CreditBreakdown {
  subscription: number
  topup: number
}

export interface AuthSessionValue {
  user: User | null
  unverifiedUser: User | null
  isAuthReady: boolean
  refreshCredits: (forceRefresh?: boolean) => Promise<UserStatus | null>
  loginWithEmail: (
    email: string,
    password: string,
  ) => Promise<'success' | 'verification-required'>
  registerWithEmail: (email: string, password: string) => Promise<void>
  loginWithGoogle: () => Promise<User>
  loginWithTwitter: () => Promise<User>
  logout: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
  confirmReset: (oobCode: string, newPassword: string) => Promise<void>
  resendVerification: () => Promise<void>
}

export interface AuthBillingValue {
  credits: number
  creditBreakdown: CreditBreakdown
  tier: string
  customerId: string | null
  canceledAtPeriodEnd: boolean
  isStatusLoading: boolean
  isStatusError: boolean
}

export type AuthContextValue = AuthSessionValue & AuthBillingValue

const AuthSessionContext = React.createContext<AuthSessionValue | null>(null)
const AuthBillingContext = React.createContext<AuthBillingValue | null>(null)

function isAuthOrPrivatePath(pathname: string): boolean {
  return (
    pathname.startsWith('/u/') ||
    pathname === '/myhub' ||
    pathname.startsWith('/myhub/') ||
    pathname === '/submit' ||
    pathname.startsWith('/submit/') ||
    pathname === '/account' ||
    pathname.startsWith('/account/') ||
    pathname === '/history' ||
    pathname.startsWith('/history/') ||
    pathname === '/plans/checkout/success' ||
    pathname.startsWith('/plans/checkout/success/')
  )
}

function writeSessionHint(active: boolean): void {
  try {
    if (typeof window === 'undefined') return
    if (active) {
      window.localStorage.setItem(AUTH_SESSION_HINT_KEY, '1')
    } else {
      window.localStorage.removeItem(AUTH_SESSION_HINT_KEY)
    }
  } catch {
    // Ignore restricted storage errors
  }
}

function isVerifiedFirebaseUser(fbUser: User): boolean {
  if (fbUser.emailVerified) {
    return true
  }
  return fbUser.providerData.some((provider) => provider.providerId === 'twitter.com')
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const queryClient = useQueryClient()

  const [user, setUser] = React.useState<User | null>(null)
  const [unverifiedUser, setUnverifiedUser] = React.useState<User | null>(null)
  const [isAuthReady, setIsAuthReady] = React.useState(false)
  const handledActionCodeRef = React.useRef<string | null>(null)
  const mountedRef = React.useRef(true)
  const unsubscribeRef = React.useRef<(() => void) | null>(null)
  const listenerPendingRef = React.useRef(false)
  const idbCheckedRef = React.useRef(false)

  const syncUserState = React.useCallback((fbUser: User | null) => {
    writeSessionHint(Boolean(fbUser))
    if (!fbUser) {
      setUser(null)
      setUnverifiedUser(null)
      return
    }
    if (isVerifiedFirebaseUser(fbUser)) {
      setUser(fbUser)
      setUnverifiedUser(null)
    } else {
      setUser(null)
      setUnverifiedUser(fbUser)
    }
  }, [])

  const ensureAuthListener = React.useCallback(async () => {
    if (unsubscribeRef.current || listenerPendingRef.current) {
      return loadFirebase()
    }
    listenerPendingRef.current = true
    try {
      const loaded = await loadFirebase()
      if (!mountedRef.current) {
        return loaded
      }
      if (!unsubscribeRef.current) {
        unsubscribeRef.current = loaded.authModule.onAuthStateChanged(loaded.auth, (fbUser) => {
          if (!mountedRef.current) return
          syncUserState(fbUser)
          setIsAuthReady(true)
        })
      }
      return loaded
    } catch (err) {
      if (mountedRef.current) {
        setIsAuthReady(true)
      }
      throw err
    } finally {
      listenerPendingRef.current = false
    }
  }, [syncUserState])

  React.useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
        unsubscribeRef.current = null
      }
    }
  }, [])

  React.useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    const currentPath = pathname || window.location.pathname
    const { search } = window.location
    const hasHint = hasAuthSessionHint()
    const hasVerifyAction =
      currentPath === '/' && search.includes('oobCode=') && search.includes('mode=verifyEmail')
    const hasResetAction =
      currentPath === '/' && search.includes('oobCode=') && search.includes('mode=resetPassword')
    const isAuthOrPrivateRoute = isAuthOrPrivatePath(currentPath)

    if (hasResetAction) {
      const params = new URLSearchParams(search)
      const oobCode = params.get('oobCode')
      if (oobCode) {
        const actionKey = `resetPassword:${oobCode}`
        if (handledActionCodeRef.current !== actionKey) {
          handledActionCodeRef.current = actionKey
          router.replace(
            `/u/resetpassword?mode=resetPassword&oobCode=${encodeURIComponent(oobCode)}`,
          )
        }
      }
      setIsAuthReady(true)
      return
    }

    if (hasVerifyAction) {
      const params = new URLSearchParams(search)
      const oobCode = params.get('oobCode')
      if (oobCode) {
        const actionKey = `verifyEmail:${oobCode}`
        if (handledActionCodeRef.current !== actionKey) {
          handledActionCodeRef.current = actionKey
          void ensureAuthListener()
            .then(async ({ auth, authModule }) => {
              await authModule.applyActionCode(auth, oobCode)
              if (auth.currentUser) {
                await auth.currentUser.reload()
                syncUserState(auth.currentUser)
              }
              router.replace('/u/welcome?verified=1')
            })
            .catch(() => {
              router.replace('/u/login')
            })
        }
      } else {
        void ensureAuthListener().catch(() => undefined)
      }
      return
    }

    if (unsubscribeRef.current) {
      return
    }

    if (hasHint || isAuthOrPrivateRoute) {
      void ensureAuthListener().catch(() => undefined)
      return
    }

    // Anonymous visitor on a public route: resolve immediately without downloading Firebase
    setIsAuthReady(true)
    if (!idbCheckedRef.current) {
      idbCheckedRef.current = true
      try {
        if (typeof indexedDB !== 'undefined' && typeof indexedDB.databases === 'function') {
          void indexedDB
            .databases()
            .then((dbs) => {
              if (!mountedRef.current || unsubscribeRef.current) return
              if (dbs.some((db) => db.name === 'firebaseLocalStorageDb')) {
                void ensureAuthListener().catch(() => undefined)
              }
            })
            .catch(() => undefined)
        }
      } catch {
        // Ignore restricted IndexedDB environments
      }
    }
  }, [ensureAuthListener, pathname, router, syncUserState])

  React.useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key !== AUTH_SESSION_HINT_KEY) {
        return
      }
      if (event.newValue === '1') {
        void ensureAuthListener().catch(() => undefined)
      } else {
        setUser(null)
        setUnverifiedUser(null)
        queryClient.removeQueries({ queryKey: ['payment-status'] })
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [ensureAuthListener, queryClient])

  const paymentStatusQuery = useQuery<UserStatus>({
    queryKey: ['payment-status', user?.uid],
    queryFn: () => getPaymentStatus(false),
    enabled: Boolean(user),
    staleTime: 60_000,
  })

  const paymentStatus = paymentStatusQuery.data

  const creditBreakdown = React.useMemo<CreditBreakdown>(() => {
    const rawSub = paymentStatus?.rem_mins_sub_credits?.[0]
    const rawTopup = paymentStatus?.rem_mins_sub_credits?.[1]
    const subscription =
      typeof rawSub === 'number' && Number.isFinite(rawSub) ? Math.max(0, rawSub) : 0
    const topup =
      typeof rawTopup === 'number' && Number.isFinite(rawTopup) ? Math.max(0, rawTopup) : 0
    return { subscription, topup }
  }, [paymentStatus])

  const credits = creditBreakdown.subscription + creditBreakdown.topup
  const tier = paymentStatus?.current_tier || 'free'
  const customerId = paymentStatus?.customer_id ?? null
  const canceledAtPeriodEnd = Boolean(paymentStatus?.canceled_at_period_end)
  const isStatusLoading = Boolean(user) && paymentStatusQuery.isLoading

  const refreshCredits = React.useCallback(
    async (forceRefresh = false): Promise<UserStatus | null> => {
      const currentUid = user?.uid ?? getCachedFirebaseAuth()?.currentUser?.uid
      if (!currentUid) {
        return null
      }
      try {
        await queryClient.cancelQueries({ queryKey: ['payment-status', currentUid] })
        const status = await getPaymentStatus(forceRefresh)
        queryClient.setQueryData(['payment-status', currentUid], status)
        return status
      } catch {
        return null
      }
    },
    [queryClient, user?.uid],
  )

  const loginWithEmail = React.useCallback(
    async (
      email: string,
      password: string,
    ): Promise<'success' | 'verification-required'> => {
      const { auth, authModule } = await ensureAuthListener()
      const credential = await authModule.signInWithEmailAndPassword(auth, email, password)
      syncUserState(credential.user)
      return isVerifiedFirebaseUser(credential.user) ? 'success' : 'verification-required'
    },
    [ensureAuthListener, syncUserState],
  )

  const registerWithEmail = React.useCallback(
    async (email: string, password: string): Promise<void> => {
      const { auth, authModule } = await ensureAuthListener()
      const credential = await authModule.createUserWithEmailAndPassword(auth, email, password)
      await authModule.sendEmailVerification(credential.user)
      syncUserState(credential.user)
    },
    [ensureAuthListener, syncUserState],
  )

  const loginWithGoogle = React.useCallback(async (): Promise<User> => {
    const { auth, authModule } = await ensureAuthListener()
    const provider = new authModule.GoogleAuthProvider()
    const credential = await authModule.signInWithPopup(auth, provider)
    syncUserState(credential.user)
    return credential.user
  }, [ensureAuthListener, syncUserState])

  const loginWithTwitter = React.useCallback(async (): Promise<User> => {
    const { auth, authModule } = await ensureAuthListener()
    const provider = new authModule.TwitterAuthProvider()
    const credential = await authModule.signInWithPopup(auth, provider)
    syncUserState(credential.user)
    return credential.user
  }, [ensureAuthListener, syncUserState])

  const logout = React.useCallback(async (): Promise<void> => {
    const { auth, authModule } = await loadFirebase()
    await authModule.signOut(auth)
    syncUserState(null)
    queryClient.removeQueries({ queryKey: ['payment-status'] })
  }, [queryClient, syncUserState])

  const resetPassword = React.useCallback(async (email: string): Promise<void> => {
    const { auth, authModule } = await loadFirebase()
    await authModule.sendPasswordResetEmail(auth, email)
  }, [])

  const confirmReset = React.useCallback(
    async (oobCode: string, newPassword: string): Promise<void> => {
      const { auth, authModule } = await loadFirebase()
      await authModule.confirmPasswordReset(auth, oobCode, newPassword)
    },
    [],
  )

  const resendVerification = React.useCallback(async (): Promise<void> => {
    const { auth, authModule } = await loadFirebase()
    const target = auth.currentUser ?? unverifiedUser
    if (!target) {
      throw new Error('Sign in to resend the verification email.')
    }
    await authModule.sendEmailVerification(target)
  }, [unverifiedUser])

  const sessionValue = React.useMemo<AuthSessionValue>(
    () => ({
      user,
      unverifiedUser,
      isAuthReady,
      refreshCredits,
      loginWithEmail,
      registerWithEmail,
      loginWithGoogle,
      loginWithTwitter,
      logout,
      resetPassword,
      confirmReset,
      resendVerification,
    }),
    [
      user,
      unverifiedUser,
      isAuthReady,
      refreshCredits,
      loginWithEmail,
      registerWithEmail,
      loginWithGoogle,
      loginWithTwitter,
      logout,
      resetPassword,
      confirmReset,
      resendVerification,
    ],
  )

  const billingValue = React.useMemo<AuthBillingValue>(
    () => ({
      credits,
      creditBreakdown,
      tier,
      customerId,
      canceledAtPeriodEnd,
      isStatusLoading,
      isStatusError: paymentStatusQuery.isError,
    }),
    [
      credits,
      creditBreakdown,
      tier,
      customerId,
      canceledAtPeriodEnd,
      isStatusLoading,
      paymentStatusQuery.isError,
    ],
  )

  return (
    <AuthSessionContext.Provider value={sessionValue}>
      <AuthBillingContext.Provider value={billingValue}>{children}</AuthBillingContext.Provider>
    </AuthSessionContext.Provider>
  )
}

export function useAuthSession(): AuthSessionValue {
  const ctx = React.useContext(AuthSessionContext)
  if (!ctx) {
    throw new Error('useAuthSession must be used within an AuthProvider')
  }
  return ctx
}

export function useAuth(): AuthContextValue {
  const session = React.useContext(AuthSessionContext)
  const billing = React.useContext(AuthBillingContext)
  if (!session || !billing) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return React.useMemo(() => ({ ...session, ...billing }), [session, billing])
}

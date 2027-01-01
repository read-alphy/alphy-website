import { apiFetch, ApiError } from '@/lib/api/client'
import { loadFirebase } from '@/lib/firebase'

const PENDING = 'alphy:chatgpt:pending'

interface Transaction {
  state: string
  browser: string
  url: string
}

const messages: Record<string, string> = {
  cancelled: 'You cancelled ChatGPT sign-in.',
  expired: 'This sign-in request expired. Start again.',
  existing_account: 'Sign in with your usual method. Then select Link ChatGPT in Account.',
  already_linked: 'One of these accounts already has a ChatGPT link.',
  verified_email: 'Verify your email in ChatGPT before you continue.',
  email_mismatch: 'Use the ChatGPT account with the same email as your Alphy account.',
  recent_login: 'Sign out and sign back in to Alphy before you link ChatGPT.',
  firebase_login: 'Sign in to Alphy again before you link ChatGPT.',
  account_unavailable: 'Check that your Alphy account is active and your email is verified.',
}

export function loginMessage(error: unknown) {
  if (
    error instanceof ApiError &&
    typeof error.detail === 'string' &&
    Object.hasOwn(messages, error.detail)
  ) {
    return messages[error.detail]
  }
  return 'Could not complete ChatGPT sign-in. Try again or use another method.'
}

export async function startChatGPT(destination: string, accountId?: string) {
  const { state, browser, url } = await apiFetch<Transaction>('/auth/chatgpt/start', {
    method: 'POST',
    auth: accountId ? 'required' : 'none',
    body: { link: Boolean(accountId) },
  })
  const target = new URL(url)
  if (target.origin !== 'https://auth.openai.com' || target.searchParams.get('state') !== state) {
    throw new Error('Invalid authorization URL')
  }
  sessionStorage.setItem(PENDING, JSON.stringify({ state, browser, destination, accountId }))
  window.location.assign(target.href)
}

export async function finishChatGPT(params: URLSearchParams) {
  const saved = JSON.parse(sessionStorage.getItem(PENDING) || 'null')
  const state = params.get('state')
  if (!state || saved?.state !== state || params.getAll('state').length !== 1) {
    throw new ApiError({ status: 400, message: 'expired', detail: 'expired' })
  }
  sessionStorage.removeItem(PENDING)
  const { auth, authModule } = await loadFirebase()
  await auth.authStateReady()
  if (saved.accountId && auth.currentUser?.uid !== saved.accountId) {
    throw new ApiError({ status: 403, message: 'firebase_login', detail: 'firebase_login' })
  }
  const valid =
    !params.has('error') &&
    params.getAll('code').length === 1 &&
    (!params.has('iss') || params.get('iss') === 'https://auth.openai.com')
  const result = await apiFetch<{ token?: string; linked?: boolean }>('/auth/chatgpt/finish', {
    method: 'POST',
    auth: saved.accountId ? 'required' : 'none',
    body: { state, browser: saved.browser, code: valid ? params.get('code') : null },
    timeoutMs: 30000,
    cache: 'no-store',
  })
  if (saved.accountId) {
    if (!result.linked) throw new Error('Link failed')
  } else {
    if (!result.token) throw new Error('No Firebase credential')
    await authModule.signInWithCustomToken(auth, result.token)
  }
  return String(saved.destination)
}

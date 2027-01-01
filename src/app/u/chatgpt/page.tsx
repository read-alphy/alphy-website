'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import { AuthAlert, AuthFrame, getSafeNextPath } from '@/components/auth/AuthFrame'
import { Button } from '@/components/ui/button'
import { finishChatGPT, loginMessage } from '@/lib/chatgpt-login'

export default function ChatGPTCallback() {
  const router = useRouter()
  const started = React.useRef(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (started.current) return
    started.current = true
    const params = new URLSearchParams(window.location.search)
    window.history.replaceState(window.history.state, '', '/u/chatgpt')
    void finishChatGPT(params)
      .then((destination) => router.replace(getSafeNextPath(destination)))
      .catch((err) => setError(loginMessage(err)))
  }, [router])

  return (
    <AuthFrame title={error ? 'ChatGPT sign-in stopped' : 'Signing in with ChatGPT…'}>
      <AuthAlert message={error} />
      {error && (
        <Button asChild>
          <Link href="/u/login">Back to sign in</Link>
        </Button>
      )}
    </AuthFrame>
  )
}

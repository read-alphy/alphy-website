'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { apiFetch } from '@/lib/api/client'
import { loginMessage, startChatGPT } from '@/lib/chatgpt-login'

interface Props {
  accountId?: string
  destination: string
  disabled?: boolean
  onBusy?: (busy: boolean) => void
  onStart?: () => void
  onError: (message: string) => void
}

export function ChatGPTButton({
  accountId,
  destination,
  disabled,
  onBusy,
  onStart,
  onError,
}: Props) {
  const [busy, setBusy] = React.useState(false)
  React.useEffect(() => {
    if (!busy) return
    function restore(event: PageTransitionEvent) {
      if (event.persisted) {
        setBusy(false)
        onBusy?.(false)
      }
    }
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [busy, onBusy])
  const { data } = useQuery({
    queryKey: ['chatgpt-status', accountId ?? null],
    queryFn: () =>
      apiFetch<{ enabled: boolean; origin?: string; linked?: boolean }>('/auth/chatgpt/status', {
        auth: accountId ? 'required' : 'none',
        cache: 'no-store',
      }),
    retry: false,
  })
  // Local development shows where the button goes before OpenAI supplies a client ID.
  if (process.env.NODE_ENV === 'development' && data && !data.enabled) {
    return (
      <div className="space-y-1.5">
        <Button type="button" variant="outline" className={accountId ? 'min-h-11' : 'w-full'} disabled>
          {accountId ? 'Link ChatGPT' : 'Continue with ChatGPT'}
        </Button>
        <p className="text-[13px] text-muted-foreground">
          Not active. OpenAI must supply a client ID first. Visitors do not see this button.
        </p>
      </div>
    )
  }
  if (!data?.enabled || typeof window === 'undefined' || data.origin !== window.location.origin)
    return null
  if (accountId && data.linked) {
    return (
      <p className="flex items-center gap-2 text-sm">
        <Check className="size-4" />
        ChatGPT linked
      </p>
    )
  }

  async function begin() {
    setBusy(true)
    onStart?.()
    onBusy?.(true)
    try {
      await startChatGPT(destination, accountId)
    } catch (error) {
      onError(loginMessage(error))
      setBusy(false)
      onBusy?.(false)
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      data-oai-siwc-button=""
      className={accountId ? 'min-h-11' : 'w-full'}
      disabled={disabled || busy}
      onClick={() => void begin()}
    >
      {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {accountId ? 'Link ChatGPT' : 'Continue with ChatGPT'}
    </Button>
  )
}

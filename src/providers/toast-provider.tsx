'use client'

import * as React from 'react'
import { AlertCircle, CheckCircle2, X } from 'lucide-react'

import { cn } from '@/lib/utils'

export type ToastVariant = 'default' | 'destructive' | 'success'

export interface ToastInput {
  title: string
  description?: string
  variant?: ToastVariant
}

export interface ToastContextValue {
  toast: (input: ToastInput) => void
}

interface ToastItem extends ToastInput {
  id: string
  variant: ToastVariant
}

const TOAST_DURATION_MS = 3500
const MAX_VISIBLE_TOASTS = 5
const EMPTY_TOASTS: readonly ToastItem[] = []

let toastsState: ToastItem[] = []
let toastCounter = 0
const toastTimers = new Map<string, ReturnType<typeof setTimeout>>()
const toastListeners = new Set<() => void>()

function emitToasts() {
  for (const listener of toastListeners) {
    listener()
  }
}

function dismissToast(id: string) {
  const timer = toastTimers.get(id)
  if (timer) {
    clearTimeout(timer)
    toastTimers.delete(id)
  }
  const next = toastsState.filter((item) => item.id !== id)
  if (next.length !== toastsState.length) {
    toastsState = next
    emitToasts()
  }
}

export function toast(input: ToastInput): void {
  toastCounter += 1
  const id = `toast-${Date.now()}-${toastCounter}`
  const nextToast: ToastItem = {
    id,
    title: input.title,
    description: input.description,
    variant: input.variant ?? 'default',
  }

  const combined = [...toastsState, nextToast]
  if (combined.length > MAX_VISIBLE_TOASTS) {
    const evicted = combined.slice(0, combined.length - MAX_VISIBLE_TOASTS)
    for (const oldItem of evicted) {
      const oldTimer = toastTimers.get(oldItem.id)
      if (oldTimer) {
        clearTimeout(oldTimer)
        toastTimers.delete(oldItem.id)
      }
    }
    toastsState = combined.slice(-MAX_VISIBLE_TOASTS)
  } else {
    toastsState = combined
  }

  const timer = setTimeout(() => {
    dismissToast(id)
  }, TOAST_DURATION_MS)
  toastTimers.set(id, timer)
  emitToasts()
}

function subscribeToasts(listener: () => void): () => void {
  toastListeners.add(listener)
  return () => {
    toastListeners.delete(listener)
  }
}

function getToastsSnapshot(): readonly ToastItem[] {
  return toastsState
}

function getServerToastsSnapshot(): readonly ToastItem[] {
  return EMPTY_TOASTS
}

const STABLE_TOAST_CONTEXT: ToastContextValue = { toast }

export function Toaster() {
  const toasts = React.useSyncExternalStore(
    subscribeToasts,
    getToastsSnapshot,
    getServerToastsSnapshot,
  )

  return (
    <div
      role="region"
      aria-label="Notifications"
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          role={item.variant === 'destructive' ? 'alert' : 'status'}
          className={cn(
            'pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg transition-all animate-in fade-in-0 slide-in-from-bottom-2',
            item.variant === 'destructive'
              ? 'border-destructive/40 bg-destructive text-destructive-foreground'
              : item.variant === 'success'
                ? 'border-emerald-500/30 bg-card text-card-foreground'
                : 'border-border bg-card text-card-foreground',
          )}
        >
          {item.variant === 'success' && (
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          )}
          {item.variant === 'destructive' && (
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-destructive-foreground"
              aria-hidden="true"
            />
          )}
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-sm font-medium leading-snug">{item.title}</p>
            {item.description ? (
              <p
                className={cn(
                  'text-xs leading-relaxed',
                  item.variant === 'destructive'
                    ? 'text-destructive-foreground/90'
                    : 'text-muted-foreground',
                )}
              >
                {item.description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(item.id)}
            aria-label="Dismiss notification"
            className={cn(
              'rounded-md p-1 opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              item.variant === 'destructive'
                ? 'text-destructive-foreground'
                : 'text-muted-foreground',
            )}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  )
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toaster />
    </>
  )
}

export function useToast(): ToastContextValue {
  return STABLE_TOAST_CONTEXT
}

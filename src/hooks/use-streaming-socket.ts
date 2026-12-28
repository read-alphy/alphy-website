'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { extractDetailMessage } from '@/lib/api/client'
import { WS_URL } from '@/lib/config'
import { getCachedFirebaseAuth, getFreshIdToken } from '@/lib/firebase'
import { type AnswerSource } from '@/types/api'

export type StreamingStatus = 'idle' | 'connecting' | 'streaming' | 'completed' | 'aborted' | 'error'

export type StreamingSocketMode = 'qa' | 'sandbox'

export interface StreamingConnectOptions {
  path?: string
  payload: Record<string, unknown>
  requireAuth?: boolean
  timeoutMs?: number
  onChunk?: (chunk: string) => void
  onSources?: (sources: AnswerSource[]) => void
  onComplete?: (fullText: string) => void
  onError?: (errorMessage: string) => void
}

export interface UseStreamingSocketReturn {
  status: StreamingStatus
  error: string | null
  isStreaming: boolean
  connect: (options: StreamingConnectOptions) => Promise<void>
  abort: () => void
  reset: () => void
}

const AUTH_EXPIRED_RE =
  /\b(401|unauthori[sz]ed|token.*expired|expired.*token|invalid.*token|id[-_\s]?token)\b/i

export function useStreamingSocket(mode: StreamingSocketMode): UseStreamingSocketReturn {
  const [status, setStatus] = useState<StreamingStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  const socketRef = useRef<WebSocket | null>(null)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const flushChunkRef = useRef<(() => void) | null>(null)
  const cancelChunkRafRef = useRef<(() => void) | null>(null)
  const sessionIdRef = useRef(0)
  const terminalRef = useRef(false)
  const mountedRef = useRef(true)

  const clearTimer = useCallback(() => {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }, [])

  const closeCurrentSocket = useCallback(
    (flushBuffered = false) => {
      clearTimer()
      if (flushBuffered) {
        flushChunkRef.current?.()
      } else {
        cancelChunkRafRef.current?.()
      }
      flushChunkRef.current = null
      cancelChunkRafRef.current = null

      const ws = socketRef.current
      socketRef.current = null
      if (ws) {
        ws.onopen = null
        ws.onmessage = null
        ws.onerror = null
        ws.onclose = null
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          try {
            ws.close(1000, 'Client closed')
          } catch {
            // Ignore close errors
          }
        }
      }
    },
    [clearTimer],
  )

  const abort = useCallback(() => {
    sessionIdRef.current += 1
    terminalRef.current = true
    closeCurrentSocket(true)
    if (mountedRef.current) {
      setStatus('aborted')
    }
  }, [closeCurrentSocket])

  const reset = useCallback(() => {
    sessionIdRef.current += 1
    terminalRef.current = true
    closeCurrentSocket(false)
    if (mountedRef.current) {
      setStatus('idle')
      setError(null)
    }
  }, [closeCurrentSocket])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      sessionIdRef.current += 1
      terminalRef.current = true
      closeCurrentSocket(false)
    }
  }, [closeCurrentSocket])

  const connect = useCallback(
    async (options: StreamingConnectOptions) => {
      const {
        path = mode === 'qa' ? '/ws/question' : '/sandbox/ws',
        payload,
        requireAuth = mode === 'sandbox',
        timeoutMs = 60000,
        onChunk,
        onSources,
        onComplete,
        onError,
      } = options

      // Cancel any in-flight stream cleanly
      closeCurrentSocket(false)
      const currentSession = ++sessionIdRef.current
      terminalRef.current = false

      if (mountedRef.current) {
        setError(null)
        setStatus('connecting')
      }

      const fail = (message: string) => {
        if (sessionIdRef.current !== currentSession || terminalRef.current) {
          return
        }
        terminalRef.current = true
        closeCurrentSocket(true)
        if (mountedRef.current) {
          setError(message)
          setStatus('error')
        }
        onError?.(message)
      }

      const hasCachedUser = Boolean(getCachedFirebaseAuth()?.currentUser)
      const initialToken =
        requireAuth || hasCachedUser ? await getFreshIdToken(false) : null
      if (sessionIdRef.current !== currentSession) {
        return
      }

      if (requireAuth && !initialToken) {
        fail('Sign in to continue.')
        return
      }

      const normalizedPath = path.startsWith('/') ? path : `/${path}`
      const wsUrl = `${WS_URL}${normalizedPath}`

      const openSocket = (token: string | null, allowAuthRetry: boolean) => {
        if (sessionIdRef.current !== currentSession || terminalRef.current) {
          return
        }

        let ws: WebSocket
        try {
          ws = new WebSocket(wsUrl)
        } catch {
          fail('Could not open streaming connection.')
          return
        }

        socketRef.current = ws
        let accumulated = ''
        let pendingChunk = ''
        let rafId: number | null = null

        const cancelPendingRaf = () => {
          if (rafId !== null) {
            cancelAnimationFrame(rafId)
            rafId = null
          }
          pendingChunk = ''
        }

        const flushPendingChunk = () => {
          if (rafId !== null) {
            cancelAnimationFrame(rafId)
            rafId = null
          }
          if (pendingChunk) {
            const toDeliver = pendingChunk
            pendingChunk = ''
            onChunk?.(toDeliver)
          }
        }

        flushChunkRef.current = flushPendingChunk
        cancelChunkRafRef.current = cancelPendingRaf

        const enqueueChunk = (chunk: string) => {
          accumulated += chunk
          pendingChunk += chunk
          if (rafId === null) {
            if (typeof requestAnimationFrame === 'function') {
              rafId = requestAnimationFrame(() => {
                rafId = null
                if (sessionIdRef.current !== currentSession || terminalRef.current) {
                  pendingChunk = ''
                  return
                }
                if (pendingChunk) {
                  const toDeliver = pendingChunk
                  pendingChunk = ''
                  onChunk?.(toDeliver)
                }
              })
            } else {
              flushPendingChunk()
            }
          }
        }

        const armTimeout = () => {
          clearTimer()
          timeoutRef.current = setTimeout(() => {
            fail('Response timed out. Try again.')
          }, timeoutMs)
        }

        const handleServerError = (message: string) => {
          if (
            allowAuthRetry &&
            !accumulated &&
            token &&
            AUTH_EXPIRED_RE.test(message) &&
            Boolean(getCachedFirebaseAuth()?.currentUser)
          ) {
            closeCurrentSocket(false)
            void getFreshIdToken(true)
              .then((refreshed) => {
                if (sessionIdRef.current !== currentSession || terminalRef.current) {
                  return
                }
                if (refreshed) {
                  openSocket(refreshed, false)
                } else {
                  fail(message)
                }
              })
              .catch(() => {
                fail(message)
              })
            return
          }
          fail(message)
        }

        armTimeout()

        ws.onopen = () => {
          if (sessionIdRef.current !== currentSession || terminalRef.current) {
            return
          }
          armTimeout()
          const outboundPayload: Record<string, unknown> = { ...payload }
          if (token) {
            outboundPayload.id_token = token
          }
          try {
            ws.send(JSON.stringify(outboundPayload))
            if (mountedRef.current) {
              setStatus('streaming')
            }
          } catch {
            fail('Failed to send request.')
          }
        }

        ws.onmessage = (event: MessageEvent) => {
          if (sessionIdRef.current !== currentSession || terminalRef.current) {
            return
          }
          armTimeout()

          const data = typeof event.data === 'string' ? event.data : ''
          if (!data) {
            return
          }

          if (mode === 'qa') {
            let parsed: unknown
            try {
              parsed = JSON.parse(data) as unknown
            } catch {
              enqueueChunk(data)
              return
            }

            if (parsed && typeof parsed === 'object') {
              const frame = parsed as Record<string, unknown>
              if ('error' in frame && frame.error !== undefined && frame.error !== null) {
                handleServerError(
                  extractDetailMessage(frame.error, 'Something went wrong while streaming.'),
                )
                return
              }
              if ('sources' in frame && Array.isArray(frame.sources)) {
                onSources?.(frame.sources as AnswerSource[])
              }
              if ('a' in frame && typeof frame.a === 'string') {
                enqueueChunk(frame.a)
              }
            }
            return
          }

          // Sandbox mode: plain text streaming chunks or "ERROR: ..." prefix
          if (data.startsWith('ERROR:')) {
            const errorMessage = data.slice('ERROR:'.length).trim() || 'Generation failed.'
            handleServerError(errorMessage)
            return
          }

          // Guard against JSON error frames even in sandbox mode
          if (data.startsWith('{') && data.endsWith('}')) {
            try {
              const parsed = JSON.parse(data) as Record<string, unknown>
              if ('error' in parsed && parsed.error !== undefined && parsed.error !== null) {
                handleServerError(
                  extractDetailMessage(parsed.error, 'Something went wrong while streaming.'),
                )
                return
              }
            } catch {
              // Treat as regular text chunk
            }
          }

          enqueueChunk(data)
        }

        ws.onerror = () => {
          fail('Connection interrupted. Try again.')
        }

        ws.onclose = (event) => {
          if (sessionIdRef.current !== currentSession || terminalRef.current) {
            return
          }
          if (event.code !== 1000 || !accumulated.trim()) {
            fail(
              event.code !== 1000
                ? 'Connection interrupted. Try again.'
                : 'No response. Try again.',
            )
            return
          }
          flushPendingChunk()
          terminalRef.current = true
          clearTimer()
          flushChunkRef.current = null
          cancelChunkRafRef.current = null
          socketRef.current = null
          if (mountedRef.current) {
            setStatus('completed')
          }
          onComplete?.(accumulated)
        }
      }

      openSocket(initialToken, true)
    },
    [mode, closeCurrentSocket, clearTimer],
  )

  return {
    status,
    error,
    isStreaming: status === 'connecting' || status === 'streaming',
    connect,
    abort,
    reset,
  }
}

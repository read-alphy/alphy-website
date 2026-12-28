'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { WS_URL } from '@/lib/config'
import { getFreshIdToken } from '@/lib/firebase'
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

function formatErrorField(value: unknown): string {
  if (typeof value === 'string' && value.trim()) {
    return value.trim()
  }
  if (Array.isArray(value)) {
    const msgs = value
      .map((item) => {
        if (typeof item === 'string') return item
        if (item && typeof item === 'object' && 'msg' in item) {
          return String((item as Record<string, unknown>).msg)
        }
        return ''
      })
      .filter(Boolean)
    if (msgs.length > 0) {
      return msgs.join('; ')
    }
  }
  if (value && typeof value === 'object') {
    try {
      return JSON.stringify(value)
    } catch {
      return 'Streaming error'
    }
  }
  return 'Something went wrong while streaming.'
}

export function useStreamingSocket(mode: StreamingSocketMode): UseStreamingSocketReturn {
  const [status, setStatus] = useState<StreamingStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  const socketRef = useRef<WebSocket | null>(null)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const sessionIdRef = useRef(0)
  const terminalRef = useRef(false)
  const mountedRef = useRef(true)

  const clearTimer = useCallback(() => {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }, [])

  const closeCurrentSocket = useCallback(() => {
    clearTimer()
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
  }, [clearTimer])

  const abort = useCallback(() => {
    sessionIdRef.current += 1
    terminalRef.current = true
    closeCurrentSocket()
    if (mountedRef.current) {
      setStatus('aborted')
    }
  }, [closeCurrentSocket])

  const reset = useCallback(() => {
    sessionIdRef.current += 1
    terminalRef.current = true
    closeCurrentSocket()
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
      closeCurrentSocket()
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
      closeCurrentSocket()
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
        closeCurrentSocket()
        if (mountedRef.current) {
          setError(message)
          setStatus('error')
        }
        onError?.(message)
      }

      const token = await getFreshIdToken(false)
      if (sessionIdRef.current !== currentSession) {
        return
      }

      if (requireAuth && !token) {
        fail('Sign in to continue.')
        return
      }

      const normalizedPath = path.startsWith('/') ? path : `/${path}`
      const wsUrl = `${WS_URL}${normalizedPath}`

      let ws: WebSocket
      try {
        ws = new WebSocket(wsUrl)
      } catch {
        fail('Could not open streaming connection.')
        return
      }

      socketRef.current = ws
      let accumulated = ''

      const armTimeout = () => {
        clearTimer()
        timeoutRef.current = setTimeout(() => {
          fail('Response timed out. Try again.')
        }, timeoutMs)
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
            // Fallback if server sends raw text unexpectedly
            accumulated += data
            onChunk?.(data)
            return
          }

          if (parsed && typeof parsed === 'object') {
            const frame = parsed as Record<string, unknown>
            if ('error' in frame && frame.error !== undefined && frame.error !== null) {
              fail(formatErrorField(frame.error))
              return
            }
            if ('sources' in frame && Array.isArray(frame.sources)) {
              onSources?.(frame.sources as AnswerSource[])
            }
            if ('a' in frame && typeof frame.a === 'string') {
              accumulated += frame.a
              onChunk?.(frame.a)
            }
          }
          return
        }

        // Sandbox mode: plain text streaming chunks or "ERROR: ..." prefix
        if (data.startsWith('ERROR:')) {
          const errorMessage = data.slice('ERROR:'.length).trim() || 'Generation failed.'
          fail(errorMessage)
          return
        }

        // Guard against JSON error frames even in sandbox mode
        if (data.startsWith('{') && data.endsWith('}')) {
          try {
            const parsed = JSON.parse(data) as Record<string, unknown>
            if ('error' in parsed && parsed.error !== undefined && parsed.error !== null) {
              fail(formatErrorField(parsed.error))
              return
            }
          } catch {
            // Treat as regular text chunk
          }
        }

        accumulated += data
        onChunk?.(data)
      }

      ws.onerror = () => {
        fail('Connection interrupted. Try again.')
      }

      ws.onclose = (event) => {
        if (sessionIdRef.current !== currentSession || terminalRef.current) {
          return
        }
        if (event.code !== 1000 || !accumulated.trim()) {
          fail(event.code !== 1000 ? 'Connection interrupted. Try again.' : 'No response. Try again.')
          return
        }
        terminalRef.current = true
        clearTimer()
        socketRef.current = null
        if (mountedRef.current) {
          setStatus('completed')
        }
        onComplete?.(accumulated)
      }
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

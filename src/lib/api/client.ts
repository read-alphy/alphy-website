import { API_URL } from '@/lib/config'
import { getFreshIdToken } from '@/lib/firebase'
import { type SourceDetail } from '@/types/api'

export interface ApiErrorInit {
  status: number
  message: string
  detail?: unknown
  isTimeout?: boolean
  isNetworkError?: boolean
}

export class ApiError extends Error {
  readonly status: number
  readonly detail: unknown
  readonly isNotFound: boolean
  readonly isUnauthorized: boolean
  readonly isTimeout: boolean
  readonly isNetworkError: boolean
  readonly isServerOrNetworkError: boolean

  constructor(init: ApiErrorInit) {
    super(init.message)
    this.name = 'ApiError'
    this.status = init.status
    this.detail = init.detail ?? init.message
    this.isNotFound = init.status === 404
    this.isUnauthorized = init.status === 401 || init.status === 403
    this.isTimeout = Boolean(init.isTimeout)
    this.isNetworkError = Boolean(init.isNetworkError)
    this.isServerOrNetworkError =
      this.isNetworkError || this.isTimeout || this.status >= 500
  }
}

export type ApiAuthMode = 'none' | 'optional' | 'required'

export interface NextFetchRequestConfig {
  revalidate?: number | false
  tags?: string[]
}

export interface ApiFetchOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  auth?: ApiAuthMode
  timeoutMs?: number
  query?: Record<string, string | number | boolean | null | undefined>
  body?: unknown
  contentType?: 'application/json' | 'text/plain'
  headers?: Record<string, string>
  next?: NextFetchRequestConfig
  cache?: RequestCache
  signal?: AbortSignal
}

function joinErrorList(items: unknown[]): string | null {
  const msgs = items
    .map((item) => {
      if (typeof item === 'string') return item
      if (item && typeof item === 'object' && 'msg' in item) {
        return String((item as Record<string, unknown>).msg)
      }
      return ''
    })
    .filter(Boolean)
  return msgs.length > 0 ? msgs.join('; ') : null
}

export function extractDetailMessage(
  payload: unknown,
  fallback: number | string = 'Request failed.',
): string {
  if (typeof payload === 'string' && payload.trim()) {
    return payload.trim()
  }

  if (Array.isArray(payload)) {
    const joined = joinErrorList(payload)
    if (joined) {
      return joined
    }
  }

  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>
    if ('detail' in record) {
      const detail = record.detail
      if (typeof detail === 'string' && detail.trim()) {
        return detail.trim()
      }
      if (Array.isArray(detail)) {
        const joined = joinErrorList(detail)
        if (joined) {
          return joined
        }
      }
      if (detail && typeof detail === 'object') {
        try {
          return JSON.stringify(detail)
        } catch {
          // fallback below
        }
      }
    }
    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message.trim()
    }
    if (typeof fallback === 'string') {
      try {
        return JSON.stringify(payload)
      } catch {
        // fallback below
      }
    }
  }

  return typeof fallback === 'number' ? `Request failed with status ${fallback}` : fallback
}

function buildUrl(
  path: string,
  query?: Record<string, string | number | boolean | null | undefined>,
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const url = new URL(`${API_URL}${normalizedPath}`)
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value))
      }
    }
  }
  return url.toString()
}

async function parseResponseBody(res: Response): Promise<unknown> {
  if (res.status === 204) {
    return undefined
  }
  const text = await res.text()
  if (!text) {
    return undefined
  }
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const {
    method = 'GET',
    auth = 'none',
    query,
    body,
    contentType = 'application/json',
    headers: extraHeaders,
    next,
    cache,
    signal: externalSignal,
  } = options

  const isServer = typeof window === 'undefined'
  const timeoutMs = options.timeoutMs ?? (isServer ? 4000 : 15000)
  const url = buildUrl(path, query)

  const execute = async (retryToken?: string): Promise<Response> => {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...extraHeaders,
    }

    if (!isServer && auth !== 'none') {
      const token = retryToken ?? (await getFreshIdToken())
      if (token) {
        headers['id-token'] = token
      } else if (auth === 'required') {
        throw new ApiError({
          status: 401,
          message: 'Sign in to continue.',
          detail: 'Authentication required',
        })
      }
    } else if (isServer && auth === 'required' && !headers['id-token']) {
      throw new ApiError({
        status: 401,
        message: 'Authentication required.',
        detail: 'Authentication required',
      })
    }

    let serializedBody: BodyInit | undefined
    if (body !== undefined) {
      if (contentType === 'text/plain') {
        headers['Content-Type'] = 'text/plain;charset=UTF-8'
        serializedBody = typeof body === 'string' ? body : String(body)
      } else {
        headers['Content-Type'] = 'application/json'
        serializedBody = JSON.stringify(body)
      }
    }

    const controller = new AbortController()
    let didTimeout = false

    const onExternalAbort = () => controller.abort()
    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort()
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true })
      }
    }

    const timeoutId = setTimeout(() => {
      didTimeout = true
      controller.abort()
    }, timeoutMs)

    try {
      const fetchInit: RequestInit & { next?: NextFetchRequestConfig } = {
        method,
        headers,
        body: serializedBody,
        signal: controller.signal,
      }
      if (cache !== undefined) {
        fetchInit.cache = cache
      }
      if (next !== undefined) {
        fetchInit.next = next
      }

      return await fetch(url, fetchInit)
    } catch (err) {
      if (err instanceof ApiError) {
        throw err
      }
      if (didTimeout) {
        throw new ApiError({
          status: 0,
          message: 'Request timed out. Try again.',
          detail: 'Timeout',
          isTimeout: true,
        })
      }
      if (externalSignal?.aborted) {
        throw err
      }
      throw new ApiError({
        status: 0,
        message: 'Unable to reach Alphy right now.',
        detail: err instanceof Error ? err.message : 'Network error',
        isNetworkError: true,
      })
    } finally {
      clearTimeout(timeoutId)
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort)
      }
    }
  }

  let res = await execute()

  if (res.status === 401 && !isServer && auth !== 'none') {
    const refreshedToken = await getFreshIdToken(true)
    if (refreshedToken) {
      res = await execute(refreshedToken)
    }
  }

  const parsed = await parseResponseBody(res)

  if (!res.ok) {
    const detail =
      parsed && typeof parsed === 'object' && 'detail' in (parsed as Record<string, unknown>)
        ? (parsed as Record<string, unknown>).detail
        : parsed

    throw new ApiError({
      status: res.status,
      message: extractDetailMessage(parsed, res.status),
      detail,
    })
  }

  return parsed as T
}

export interface UploadAudioParams {
  file: File
  isPublic: boolean
  onProgress?: (pct: number) => void
  signal?: AbortSignal
}

function sendAudioUploadXhr(
  url: string,
  file: File,
  token: string,
  onProgress?: (pct: number) => void,
  signal?: AbortSignal,
): Promise<SourceDetail> {
  return new Promise<SourceDetail>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    const formData = new FormData()
    formData.append('file', file)

    const onAbort = () => {
      xhr.abort()
    }

    if (signal) {
      if (signal.aborted) {
        reject(new DOMException('Upload aborted', 'AbortError'))
        return
      }
      signal.addEventListener('abort', onAbort, { once: true })
    }

    const cleanup = () => {
      if (signal) {
        signal.removeEventListener('abort', onAbort)
      }
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const pct = Math.min(100, Math.max(0, Math.round((event.loaded / event.total) * 100)))
        onProgress(pct)
      }
    }

    xhr.onload = () => {
      cleanup()
      let parsed: unknown = undefined
      if (xhr.responseText) {
        try {
          parsed = JSON.parse(xhr.responseText) as unknown
        } catch {
          parsed = xhr.responseText
        }
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        if (onProgress) {
          onProgress(100)
        }
        resolve(parsed as SourceDetail)
        return
      }

      const detail =
        parsed && typeof parsed === 'object' && 'detail' in (parsed as Record<string, unknown>)
          ? (parsed as Record<string, unknown>).detail
          : parsed

      reject(
        new ApiError({
          status: xhr.status,
          message: extractDetailMessage(parsed, xhr.status),
          detail,
        }),
      )
    }

    xhr.onerror = () => {
      cleanup()
      reject(
        new ApiError({
          status: 0,
          message: 'Upload failed due to a network error.',
          detail: 'Network error',
          isNetworkError: true,
        }),
      )
    }

    xhr.ontimeout = () => {
      cleanup()
      reject(
        new ApiError({
          status: 0,
          message: 'Upload timed out. Try again.',
          detail: 'Timeout',
          isTimeout: true,
        }),
      )
    }

    xhr.onabort = () => {
      cleanup()
      reject(new DOMException('Upload aborted', 'AbortError'))
    }

    xhr.open('POST', url, true)
    xhr.timeout = 30 * 60 * 1000
    xhr.setRequestHeader('id-token', token)
    xhr.send(formData)
  })
}

export async function uploadAudioWithProgress(
  params: UploadAudioParams,
): Promise<SourceDetail> {
  const { file, isPublic, onProgress, signal } = params
  const token = await getFreshIdToken(false)
  if (!token) {
    throw new ApiError({
      status: 401,
      message: 'Sign in to upload audio.',
      detail: 'Authentication required',
    })
  }

  const url = buildUrl('/sources/upload', { is_public: isPublic })

  try {
    return await sendAudioUploadXhr(url, file, token, onProgress, signal)
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && !signal?.aborted) {
      const refreshedToken = await getFreshIdToken(true)
      if (refreshedToken) {
        return sendAudioUploadXhr(url, file, refreshedToken, onProgress, signal)
      }
    }
    throw err
  }
}

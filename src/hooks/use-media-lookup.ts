'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/lib/api/client'
import { getSourceDetail } from '@/lib/api/endpoints'
import { parseMediaUrl } from '@/lib/media-url'
import { useAuthSession } from '@/providers/auth-provider'

// A lookup error is not proof that the recording is missing.
export function useMediaLookup(input: string) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const media = useMemo(() => parseMediaUrl(input.trim()), [input])
  const { user } = useAuthSession()
  const [ready, setReady] = useState('')
  const prevLenRef = useRef(input.length)
  const url = media?.normalizedUrl

  const isPasted = Math.abs(input.length - prevLenRef.current) >= 8
  prevLenRef.current = input.length

  const isInstant = Boolean(media && (media.sourceType === 'yt' || isPasted))

  useEffect(() => {
    if (!url) {
      setReady('')
      return
    }
    if (isInstant) {
      setReady(url)
      return
    }
    const timer = setTimeout(() => setReady(url), 220)
    return () => clearTimeout(timer)
  }, [url, isInstant])

  const flush = useCallback(() => {
    if (url) setReady(url)
  }, [url])

  const query = useQuery({
    queryKey: ['media-lookup', user?.uid, url],
    enabled: Boolean(media && (isInstant || ready === url)),
    queryFn: async ({ signal }) => {
      const detail = await getSourceDetail(media!.sourceType, media!.sourceId, {
        signal,
        timeoutMs: 5000,
      })
      const ownerKey = user?.uid ?? 'anon'
      queryClient.setQueryData(
        ['source-detail', media!.sourceType, media!.sourceId, ownerKey],
        detail,
      )
      queryClient.setQueryData(['source', media!.sourceType, media!.sourceId, ownerKey], detail)
      return detail
    },
    select: (source) => source.title || source.source_id,
    retry: false,
    gcTime: 60_000,
  })

  const missing = query.error instanceof ApiError && query.error.isNotFound
  const href = media
    ? missing
      ? '/submit?url=' + encodeURIComponent(media.normalizedUrl)
      : '/' + media.sourceType + '/' + encodeURIComponent(media.sourceId)
    : ''

  useEffect(() => {
    if (!media || query.isPending || !href) return
    router.prefetch(href)
  }, [media, query.isPending, href, router])

  if (!media) return null

  const action = missing ? 'Submit link' : query.isError ? 'Open link' : 'Open summary'
  const description = query.isPending
    ? 'Checking the archive…'
    : missing
      ? 'This link is new to Alphy.'
      : query.isError
        ? 'Could not check the archive.'
        : query.data
  return { media, href, action, description, pending: query.isPending, flush }
}

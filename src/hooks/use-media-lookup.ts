'use client'

import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ApiError } from '@/lib/api/client'
import { getSourceDetail } from '@/lib/api/endpoints'
import { parseMediaUrl } from '@/lib/media-url'
import { useAuth } from '@/providers/auth-provider'

// A lookup error is not proof that the recording is missing.
export function useMediaLookup(input: string) {
  const media = useMemo(() => parseMediaUrl(input.trim()), [input])
  const { user } = useAuth()
  const [ready, setReady] = useState('')
  const url = media?.normalizedUrl
  useEffect(() => {
    if (!url) return
    const timer = setTimeout(() => setReady(url), 220)
    return () => clearTimeout(timer)
  }, [url])
  const query = useQuery({
    queryKey: ['media-lookup', user?.uid, url],
    enabled: Boolean(media && ready === url),
    queryFn: ({ signal }) =>
      getSourceDetail(media!.sourceType, media!.sourceId, { signal, timeoutMs: 5000 }),
    select: (source) => source.title || source.source_id,
    retry: false,
    gcTime: 60_000,
  })
  if (!media) return null
  const missing = query.error instanceof ApiError && query.error.isNotFound
  const href = missing
    ? '/submit?url=' + encodeURIComponent(media.normalizedUrl)
    : '/' + media.sourceType + '/' + encodeURIComponent(media.sourceId)
  const action = missing ? 'Submit link' : query.isError ? 'Open link' : 'Open summary'
  const description = query.isPending
    ? 'Checking the archive…'
    : missing
      ? 'This link is new to Alphy.'
      : query.isError
        ? 'Could not check the archive.'
        : query.data
  return { media, href, action, description, pending: query.isPending }
}

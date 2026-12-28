'use client'

import { useEffect, useRef, useState } from 'react'

function coverIndex(seed: string): number {
  let sum = 0
  for (let i = 0; i < seed.length; i++) {
    sum = (sum * 31 + seed.charCodeAt(i)) % 6
  }
  return sum
}

// Use a stable local print for records with a missing or expired remote thumbnail.
export function Cover({
  src,
  seed,
  className,
  priority = false,
}: {
  src?: string | null
  seed: string
  className?: string
  priority?: boolean
}) {
  const [failed, setFailed] = useState<string>()
  const imgRef = useRef<HTMLImageElement>(null)
  const remote = Boolean(src && failed !== src)

  useEffect(() => {
    const img = imgRef.current
    if (remote && src && img?.complete && !img.naturalWidth) {
      setFailed(src)
    }
  }, [remote, src])

  return (
    <img
      ref={imgRef}
      src={remote && src ? src : `/covers/${coverIndex(seed)}.svg`}
      alt=""
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      onError={remote && src ? () => setFailed(src) : undefined}
      className={className}
    />
  )
}

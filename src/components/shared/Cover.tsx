'use client'

import { useState } from 'react'

// Use a stable local print for records with a missing or expired remote thumbnail.
export function Cover({
  src,
  seed,
  className,
}: {
  src?: string | null
  seed: string
  className?: string
}) {
  const [failed, setFailed] = useState<string>()
  const index = Array.from(seed).reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 6, 0)
  const remote = src && failed !== src
  return (
    <img
      ref={(img) => {
        // A failed server-rendered image can finish before React handles events.
        if (remote && img?.complete && !img.naturalWidth) setFailed(src)
      }}
      src={remote ? src : `/covers/${index}.svg`}
      alt=""
      loading="lazy"
      decoding="async"
      onError={remote ? () => setFailed(src) : undefined}
      className={className}
    />
  )
}

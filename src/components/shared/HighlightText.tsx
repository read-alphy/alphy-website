'use client'

import * as React from 'react'

export interface HighlightTextProps {
  text: string
  query?: string
  splitTerms?: boolean
  markClassName?: string
}

const DEFAULT_MARK_CLASS = 'rounded bg-amber-200/70 px-0.5 text-inherit dark:bg-amber-400/25'

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function HighlightText({
  text,
  query,
  splitTerms = false,
  markClassName = DEFAULT_MARK_CLASS,
}: HighlightTextProps) {
  const regex = React.useMemo(() => {
    const trimmed = query?.trim()
    if (!trimmed) return null
    if (!splitTerms) {
      return new RegExp(`(${escapeRegex(trimmed)})`, 'gi')
    }
    const terms = Array.from(
      new Set(
        trimmed
          .split(/\s+/)
          .map((t) => t.replace(/^["'.,!?;:()]+|["'.,!?;:()]+$/g, ''))
          .filter((t) => t.length >= 2),
      ),
    )
    if (terms.length === 0) return null
    return new RegExp(`(${terms.map(escapeRegex).join('|')})`, 'gi')
  }, [query, splitTerms])

  if (!regex) return <>{text}</>

  const parts = text.split(regex)
  return (
    <>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <mark key={idx} className={markClassName}>
            {part}
          </mark>
        ) : part ? (
          <React.Fragment key={idx}>{part}</React.Fragment>
        ) : null,
      )}
    </>
  )
}

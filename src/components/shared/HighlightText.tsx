import * as React from 'react'

export function HighlightText({ text, query }: { text: string; query?: string }) {
  const trimmed = query?.trim()
  if (!trimmed) return <>{text}</>
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const lower = trimmed.toLowerCase()
  return (
    <>
      {text.split(new RegExp(`(${escaped})`, 'gi')).map((part, idx) =>
        part.toLowerCase() === lower ? (
          <mark
            key={`${idx}-${part}`}
            className="rounded bg-amber-200/70 px-0.5 text-inherit dark:bg-amber-400/25"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={`${idx}-${part}`}>{part}</React.Fragment>
        ),
      )}
    </>
  )
}

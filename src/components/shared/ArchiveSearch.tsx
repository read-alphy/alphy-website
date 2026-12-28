'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Loader2, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useMediaLookup } from '@/hooks/use-media-lookup'

interface Props {
  value: string
  onChange: (value: string) => void
  onSearch: (value: string) => void
}

export function ArchiveSearch({ value, onChange, onSearch }: Props) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const lookup = useMediaLookup(value)
  const [submitted, setSubmitted] = useState('')
  const destination = lookup && !lookup.pending ? lookup.href : null

  // Keep Enter on a newly pasted URL tied to that URL while the check runs.
  useEffect(() => {
    if (destination && submitted === value) {
      setSubmitted('')
      router.push(destination)
    }
  }, [submitted, destination, value, router])

  function change(next: string) {
    setSubmitted('')
    onChange(next)
  }
  const label = lookup ? (lookup.pending ? 'Checking link' : lookup.action) : 'Search'
  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        if (lookup) {
          lookup.flush()
          if (!lookup.pending) {
            setSubmitted('')
            router.push(lookup.href)
          } else {
            setSubmitted(value)
          }
        } else {
          onSearch(value.trim())
        }
      }}
    >
      <div className="flex items-center rounded-2xl border border-input bg-card p-1.5 pl-4 shadow-[0_4px_18px_-6px_rgba(34,30,74,0.14)] transition-shadow focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10 sm:pl-5">
        <Search aria-hidden className="mr-3 size-5 shrink-0 text-muted-foreground" />
        <input
          ref={input}
          type="text"
          enterKeyHint="search"
          autoComplete="off"
          aria-label="Search archive"
          placeholder="Search or paste a link"
          value={value}
          onChange={(e) => change(e.target.value)}
          className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:h-12"
        />
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
            onClick={() => {
              change('')
              input.current?.focus()
            }}
          >
            <X className="size-4" />
          </button>
        )}
        <Button
          type="submit"
          aria-label={label}
          className="h-11 min-w-11 rounded-xl px-3 sm:h-12 sm:px-6"
        >
          <span className="hidden sm:inline">{label}</span>
          {lookup?.pending ? <Loader2 className="animate-spin" /> : <ArrowRight />}
        </Button>
      </div>
      {lookup && (
        <p role="status" className="mt-3 text-sm [overflow-wrap:anywhere]">
          <strong>{lookup.media.platformName}</strong> · {lookup.description}
          {!lookup.pending && (
            <span className="font-semibold text-primary sm:hidden"> · {lookup.action}</span>
          )}
        </p>
      )}
    </form>
  )
}

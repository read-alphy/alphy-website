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
      <div className="flex items-center rounded-xl border border-input bg-card p-1 pl-4 transition-colors focus-within:border-primary sm:pl-5">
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
          className="h-[52px] min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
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
          size="lg"
          className="min-w-[52px] px-3 sm:px-6"
        >
          <span className="hidden sm:inline">{label}</span>
          {lookup?.pending ? <Loader2 className="animate-spin" /> : <ArrowRight />}
        </Button>
      </div>
      {lookup && (
        <p role="status" className="mt-3 text-sm [overflow-wrap:anywhere]">
          <strong>{lookup.media.platformName}</strong> · {lookup.description}
          {!lookup.pending && (
            <span className="text-primary sm:hidden"> · {lookup.action}</span>
          )}
        </p>
      )}
    </form>
  )
}

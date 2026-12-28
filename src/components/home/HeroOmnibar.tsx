'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowUpRight } from 'lucide-react'
import { ArchiveSearch } from '@/components/shared/ArchiveSearch'

const moments = (term: string) => '/explore?q=' + encodeURIComponent(term) + '&tab=moments'

export function HeroOmnibar() {
  const router = useRouter()
  const [value, setValue] = useState('')
  return (
    <header className="relative isolate overflow-hidden border-b border-border bg-[#f4f2fc] dark:bg-[#19182a]">
      <div aria-hidden className="soundscape" />
      <div className="mx-auto max-w-[1240px] px-5 pb-9 pt-12 sm:px-9 sm:py-16 xl:px-14 xl:py-20">
        <div className="max-w-2xl md:w-[72%] xl:w-[63%]">
          <h1 className="font-serif text-[clamp(2.65rem,4.1vw,4.15rem)] font-medium leading-[1.04] tracking-[-.045em]">
            Search the <em className="whitespace-nowrap text-primary">spoken word.</em>
          </h1>
          <p className="mb-6 mt-3 max-w-[46ch] text-[15px] leading-relaxed text-foreground/75 sm:mb-8 sm:text-lg">
            Find a moment in a podcast, talk, or video. Paste a link to get a transcript and summary.
          </p>
          <ArchiveSearch
            value={value}
            onChange={setValue}
            onSearch={(term) => router.push(term ? moments(term) : '/explore')}
          />
          {!value && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 text-xs font-medium sm:text-[13px]">
              <span className="text-muted-foreground">Try</span>
              {['Memory', 'Climate', 'AI safety'].map((term) => (
                <Link
                  key={term}
                  href={moments(term)}
                  className="inline-flex min-h-9 items-center gap-1 hover:text-primary hover:underline"
                >
                  {term}
                  <ArrowUpRight className="size-3.5 text-primary" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

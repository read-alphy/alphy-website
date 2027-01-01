'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'

import { PlatformIcon } from '@/components/shared/PlatformIcon'
import { BrandTile } from '@/components/shell/BrandLogo'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { VerifiedCitation } from '@/types/api'

export interface ResearchAnswerProps {
  text: string
  language?: string | null
  citations: Record<string, VerifiedCitation>
  renderCitation: (citation: VerifiedCitation) => ReactNode
}

type CitationChip = { citation: VerifiedCitation; number: number }
type TextPart = string | CitationChip[]

/** The direct answer. The text marks each claim with its citation id, such as [c_yt_abc_12]. */
export function ResearchAnswer({ text, language, citations, renderCitation }: ResearchAnswerProps) {
  const cited: VerifiedCitation[] = []

  const tokenize = (line: string): TextPart[] =>
    line.split(/\s*\[([^\]]+)\]/).map((part, i) => {
      if (i % 2 === 0) return part
      return part
        .split(',')
        .map((id) => citations[id.trim()])
        .filter(Boolean)
        .map((citation) => {
          if (!cited.includes(citation)) cited.push(citation)
          return { citation, number: cited.indexOf(citation) + 1 }
        })
    })

  // Support both paragraph breaks (\n\n) and single-newline structured bullets (\n• / \n- ).
  const blocks = text
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean)
    .flatMap((block) => {
      const lines = block
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
      const out: Array<{ isBullet: boolean; parts: TextPart[] }> = []
      for (const line of lines) {
        const bulletMatch = line.match(/^(?:[•*-]|\d+\.)\s+(.+)$/)
        if (bulletMatch) {
          out.push({ isBullet: true, parts: tokenize(bulletMatch[1]) })
        } else {
          out.push({ isBullet: false, parts: tokenize(line) })
        }
      }
      return out
    })

  const renderParts = (parts: TextPart[]) =>
    parts.map((part, i) =>
      typeof part === 'string'
        ? part
        : part.map(({ citation, number }) => (
            <Popover key={`${i}-${citation.claim_id}`}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={`Source ${number}: ${citation.show_title}, ${citation.timestamp_label}`}
                  className="ml-1 inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-secondary px-1.5 align-[0.1em] text-[13px] leading-none tabular-nums text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {number}
                </button>
              </PopoverTrigger>
              <PopoverContent
                lang="en"
                align="start"
                className="w-[min(92vw,420px)] space-y-3 p-4 text-sm"
              >
                {renderCitation(citation)}
              </PopoverContent>
            </Popover>
          )),
    )

  return (
    <section aria-labelledby="research-answer" className="space-y-8">
      <h2 id="research-answer" className="h-sec flex items-center gap-3">
        <BrandTile className="size-8 rounded-lg" />
        Answer
      </h2>
      <div lang={language || undefined} className="max-w-[44em] space-y-4 text-lg leading-7 sm:text-xl sm:leading-8">
        {blocks.map((block, idx) =>
          block.isBullet ? (
            <div key={idx} className="flex items-start gap-3 pl-1">
              <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary" />
              <div className="min-w-0 flex-1">{renderParts(block.parts)}</div>
            </div>
          ) : (
            <div key={idx}>{renderParts(block.parts)}</div>
          ),
        )}
      </div>
      {cited.length > 0 && (
        <div>
          <h3 className="text-sm text-muted-foreground">Sources in this answer</h3>
          <ol className="mt-3 grid grid-cols-1 gap-x-10 border-t border-foreground md:grid-cols-2">
            {cited.map((citation, i) => {
              const isExternal = citation.alphy_url.startsWith('http://') || citation.alphy_url.startsWith('https://')
              const inner = (
                <>
                  <span className="w-5 shrink-0 text-sm tabular-nums text-muted-foreground">{i + 1}</span>
                  <PlatformIcon type={citation.source_type} />
                  <span className="min-w-0 flex-1 truncate">
                    {citation.episode_title || citation.show_title}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-sm tabular-nums text-muted-foreground">
                    {citation.timestamp_label}
                    {isExternal ? <ExternalLink className="h-3 w-3" /> : null}
                  </span>
                </>
              )
              return (
                <li key={citation.claim_id} className="border-b border-border">
                  {isExternal ? (
                    <a
                      href={citation.alphy_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 py-3 transition-colors hover:text-primary"
                    >
                      {inner}
                    </a>
                  ) : (
                    <Link
                      href={citation.alphy_url}
                      className="flex items-center gap-3 py-3 transition-colors hover:text-primary"
                    >
                      {inner}
                    </Link>
                  )}
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </section>
  )
}

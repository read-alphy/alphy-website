import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

export const dynamic = 'force-static'

export const metadata: Metadata = {
  title: 'About',
  description:
    'Transcribe, summarize, search spoken moments, and query long-form audio and video across YouTube, podcasts, X Spaces, Twitch, and uploaded recordings.',
}

const CAPABILITIES = [
  { title: 'Structured Summaries & Transcripts', detail: 'Key takeaways, chapter breakdowns, and full transcripts synced to exact timestamps.' },
  { title: 'Citation-Backed Q&A', detail: 'Ask questions across a recording, an Arc, or your library with direct timestamp jumps.' },
  { title: 'Multi-Source Arcs', detail: 'Group related talks and episodes to compare arguments and surface patterns.' },
  { title: 'Spoken Search & Studio', detail: 'Find exact spoken moments across the archive or turn sources into briefs and notes.' },
] as const

const SUPPORTED_PLATFORMS = [
  { name: 'YouTube', detail: 'Videos, livestreams, and talks' },
  { name: 'Apple Podcasts', detail: 'Full episodes via episode links' },
  { name: 'X Spaces & Video', detail: 'Recorded Spaces and long-form X videos' },
  { name: 'Twitch VODs', detail: 'Archived streams and broadcasts' },
  { name: 'Audio Uploads', detail: 'MP3, M4A, WAV, WEBM, MPGA, and MPEG' },
] as const

const FAQ_ITEMS = [
  { question: 'How do credits work?', answer: 'Credits are measured in minutes of media processed. The Starter Pack gives 600 minutes (10 hours) for $5 with no recurring commitment, and credits never expire. Browsing existing summaries, transcripts, and search is free.' },
  { question: 'What happens to private audio uploads?', answer: 'Uploads default to private so only your account can open them. Uploaded audio files are deleted from processing servers once transcription completes.' },
  { question: 'What is an Arc?', answer: 'An Arc groups related talks, podcasts, or uploads so you can ask questions that synthesize answers across all of them with timestamped citations.' },
  { question: 'Can I search inside what speakers actually said?', answer: 'Yes. Spoken passages across public recordings are indexed so you can jump straight to the exact timestamp where a quote or topic was discussed.' },
  { question: 'Do I need a subscription?', answer: 'No. Buy pay-per-use credit packs whenever you need them, or choose an optional Pro Pass on the Plans page if you transcribe weekly.' },
] as const

export default function AboutPage() {
  return (
    <div className="page space-y-20 pb-20 pt-10 sm:space-y-28 sm:pb-32 sm:pt-24">
      <header className="space-y-8">
        <h1 className="max-w-[24ch] text-[2.625rem] leading-none sm:text-[4rem]">
          Read, search, and question long-form spoken media.{' '}
          <span className="soft">Every answer links to the moment it was said.</span>
        </h1>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button asChild><Link href="/submit">Submit a recording</Link></Button>
          <Button asChild variant="secondary"><Link href="/plans">Credits &amp; Plans</Link></Button>
        </div>
      </header>

      <section className="space-y-8" aria-labelledby="capabilities-heading">
        <h2 id="capabilities-heading" className="h-sec">Capabilities</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {CAPABILITIES.map(({ title, detail }) => (
            <div key={title} className="rounded-xl bg-secondary p-6 sm:p-8">
              <h3 className="text-xl leading-[1.625rem]">{title}</h3>
              <p className="mt-1.5 leading-[1.375rem] text-muted-foreground">{detail}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-8" aria-labelledby="platforms-heading">
        <h2 id="platforms-heading" className="h-sec">Supported Platforms</h2>
        <dl className="rows">
          {SUPPORTED_PLATFORMS.map(({ name, detail }) => (
            <div key={name} className="grid gap-x-6 gap-y-1 py-[1.125rem] sm:grid-cols-[1fr_2fr]">
              <dt>{name}</dt>
              <dd className="text-muted-foreground">{detail}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="pricing-summary-heading">
        <div className="flex flex-col items-start justify-between gap-8 rounded-xl bg-secondary px-6 py-8 sm:p-16 lg:flex-row lg:items-center">
          <div className="max-w-[54ch]">
            <h2 id="pricing-summary-heading" className="h-sec">
              Pay-per-use credits: 10 hours for $5
            </h2>
            <p className="mt-2 text-muted-foreground">
              600 minutes of transcription and summarization per pack, with no subscription required.
              An optional Pro Pass is available for weekly use.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Button asChild variant="dark"><Link href="/plans">Buy Credits</Link></Button>
            <Button asChild variant="outline"><Link href="/explore">Explore Archive</Link></Button>
          </div>
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-[5fr_8fr] lg:gap-16" aria-labelledby="faq-heading">
        <h2 id="faq-heading" className="h-sec">FAQ</h2>
        <div className="space-y-6">
        <div className="rows">
          {FAQ_ITEMS.map(({ question, answer }) => (
            <Collapsible key={question} className="group">
              <CollapsibleTrigger className="flex w-full items-center justify-between gap-4 py-[1.125rem] text-left transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                <span>{question}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </CollapsibleTrigger>
              <CollapsibleContent className="max-w-[68ch] pb-5 text-muted-foreground">
                {answer}
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          Questions? Contact{' '}
          <a href="mailto:support@alphy.app" className="text-foreground underline underline-offset-4 hover:text-primary">
            support@alphy.app
          </a>
          .
        </p>
        </div>
      </section>
    </div>
  )
}

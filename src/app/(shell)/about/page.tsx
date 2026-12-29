import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRight, AudioLines, ChevronDown, FolderKanban, Headphones, MessageSquareText,
  Mic, Radio, Search, Sparkles, Tv, Video,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

export const dynamic = 'force-static'

export const metadata: Metadata = {
  title: 'About',
  description:
    'Transcribe, summarize, search spoken moments, and query long-form audio and video across YouTube, podcasts, X Spaces, Twitch, and uploaded recordings.',
}

const CAPABILITIES = [
  { title: 'Structured Summaries & Transcripts', detail: 'Key takeaways, chapter breakdowns, and full transcripts synced to exact timestamps.', icon: AudioLines },
  { title: 'Citation-Backed Q&A', detail: 'Ask questions across a recording, an Arc, or your library with direct timestamp jumps.', icon: MessageSquareText },
  { title: 'Multi-Source Arcs', detail: 'Group related talks and episodes to compare arguments and surface patterns.', icon: FolderKanban },
  { title: 'Spoken Search & Studio', detail: 'Find exact spoken moments across the archive or turn sources into briefs and notes.', icon: Sparkles },
] as const

const SUPPORTED_PLATFORMS = [
  { name: 'YouTube', detail: 'Videos, livestreams, and talks', icon: Video },
  { name: 'Apple Podcasts', detail: 'Full episodes via episode links', icon: Headphones },
  { name: 'X Spaces & Video', detail: 'Recorded Spaces and long-form X videos', icon: Radio },
  { name: 'Twitch VODs', detail: 'Archived streams and broadcasts', icon: Tv },
  { name: 'Audio Uploads', detail: 'MP3, M4A, WAV, WEBM, MPGA, and MPEG', icon: Mic },
] as const

const FAQ_ITEMS = [
  { question: 'How do credits work?', answer: 'Credits are measured in minutes of media processed. A credit pack gives 300 minutes (5 hours) for $5 with no recurring commitment. Browsing existing summaries, transcripts, and search is free.' },
  { question: 'What happens to private audio uploads?', answer: 'Uploads default to private so only your account can open them. Uploaded audio files are deleted from processing servers once transcription completes.' },
  { question: 'What is an Arc?', answer: 'An Arc groups related talks, podcasts, or uploads so you can ask questions that synthesize answers across all of them with timestamped citations.' },
  { question: 'Can I search inside what speakers actually said?', answer: 'Yes. Spoken passages across public recordings are indexed so you can jump straight to the exact timestamp where a quote or topic was discussed.' },
  { question: 'Do I need a subscription?', answer: 'No. Buy pay-per-use credit packs whenever you need them, or choose an optional Pro Pass on the Plans page if you transcribe weekly.' },
] as const

export default function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-12 px-4 py-10 sm:px-6 lg:py-14">
      <header className="max-w-[68ch] space-y-4">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Read, search, and question long-form spoken media.
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
          Alphy turns podcasts, lectures, interviews, and streams into structured summaries,
          timestamped transcripts, and citation-backed answers.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button asChild><Link href="/submit">Submit Media<ArrowRight className="h-4 w-4" /></Link></Button>
          <Button asChild variant="outline"><Link href="/plans">Credits &amp; Plans</Link></Button>
        </div>
      </header>

      <section className="space-y-4 border-t border-border pt-10" aria-labelledby="capabilities-heading">
        <h2 id="capabilities-heading" className="font-serif text-2xl font-semibold tracking-tight">Capabilities</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {CAPABILITIES.map(({ title, detail, icon: Icon }) => (
            <Card key={title}>
              <CardContent className="flex items-start gap-3.5 p-5">
                <div className="rounded-lg bg-primary/10 p-2 text-primary"><Icon className="h-5 w-5" /></div>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-foreground">{title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{detail}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-4 border-t border-border pt-10" aria-labelledby="platforms-heading">
        <h2 id="platforms-heading" className="font-serif text-2xl font-semibold tracking-tight">Supported Platforms</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SUPPORTED_PLATFORMS.map(({ name, detail, icon: Icon }) => (
            <div key={name} className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
              <div className="mt-0.5 rounded-md bg-muted p-2 text-foreground"><Icon className="h-4 w-4" /></div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{name}</p>
                <p className="text-xs leading-relaxed text-muted-foreground">{detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-border pt-10" aria-labelledby="pricing-summary-heading">
        <Card className="border-primary/20">
          <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-[54ch] space-y-1.5">
              <h2 id="pricing-summary-heading" className="font-serif text-xl font-semibold tracking-tight sm:text-2xl">
                Pay-per-use credits: 5 hours for $5
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                300 minutes of transcription and summarization per pack, with no subscription required. An optional Pro Pass is available for weekly use.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <Button asChild><Link href="/plans">Buy Credits<ArrowRight className="h-4 w-4" /></Link></Button>
              <Button asChild variant="outline"><Link href="/explore"><Search className="h-4 w-4" />Explore Archive</Link></Button>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="max-w-[68ch] space-y-4 border-t border-border pt-10" aria-labelledby="faq-heading">
        <h2 id="faq-heading" className="font-serif text-2xl font-semibold tracking-tight">FAQ</h2>
        <div className="divide-y divide-border rounded-xl border border-border bg-card">
          {FAQ_ITEMS.map(({ question, answer }) => (
            <Collapsible key={question} className="group">
              <CollapsibleTrigger className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                <span>{question}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </CollapsibleTrigger>
              <CollapsibleContent className="px-5 pb-4 text-sm leading-relaxed text-muted-foreground">
                {answer}
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          Questions? Contact{' '}
          <a href="mailto:support@alphy.app" className="font-medium text-foreground underline underline-offset-4 hover:text-primary">
            support@alphy.app
          </a>
          .
        </p>
      </section>
    </div>
  )
}

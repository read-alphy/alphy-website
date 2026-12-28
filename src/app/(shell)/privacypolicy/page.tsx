import type { Metadata } from 'next'

export const dynamic = 'force-static'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'How Alphy, Inc. collects, uses, stores, and protects account information, uploaded audio files, and library data.',
}

const POLICY_SECTIONS: readonly { heading: string; paragraphs: readonly string[] }[] = [
  {
    heading: '1. Overview',
    paragraphs: ['Alphy, Inc. ("Alphy", "we", "us") operates the Alphy web application and APIs at alphy.app. This policy explains what data we collect, how we handle uploaded audio and transcripts, and your rights.'],
  },
  {
    heading: '2. Account & Billing Data',
    paragraphs: ['Account emails and authentication identifiers are stored via Firebase Authentication (including Google or X sign-in if chosen). Payments are processed by Stripe; Alphy stores your billing customer ID, plan tier, and credit balance, and never stores full payment card numbers.'],
  },
  {
    heading: '3. Private Audio Uploads & Submitted Media',
    paragraphs: [
      'Directly uploaded audio files default to private visibility and are accessible only to your signed-in account unless you switch them to public. Uploaded audio is processed solely to generate your transcript, summary, and search index, and the original audio file is deleted from our servers once processing finishes.',
      'Public media URLs you submit (YouTube, Apple Podcasts, X Spaces, Twitch VODs) may join the shared Alphy archive. We also store your bookmarks, custom Arcs, Q&A requests, and Studio history in your library.',
    ],
  },
  {
    heading: '4. Cookies & Local Storage',
    paragraphs: ['Alphy uses essential cookies and browser storage to keep you signed in, remember your theme preference, and prevent abuse. We do not sell personal data or run third-party advertising trackers.'],
  },
  {
    heading: '5. Data Retention & Deletion Rights',
    paragraphs: ['We retain your account profile, private transcripts, Arcs, bookmarks, and Studio history while your account is active. Email support@alphy.app to request access, export, or permanent deletion; verified requests are completed within 30 days except where billing or legal records must be retained by law.'],
  },
  {
    heading: '6. Security',
    paragraphs: ['Traffic is encrypted in transit with TLS, and private endpoints require short-lived signed tokens. No online system guarantees absolute security, so use a strong, unique password.'],
  },
  {
    heading: '7. Children Under 13',
    paragraphs: ['Alphy is not directed to children under 13, and we do not knowingly collect personal information from them. Contact us if a child under 13 has provided personal data and we will delete it promptly.'],
  },
  {
    heading: '8. Policy Updates & Contact',
    paragraphs: ['Material updates to this policy will be posted on this page with an updated revision date.'],
  },
]

export default function PrivacyPolicyPage() {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:py-14">
      <header className="max-w-[68ch] space-y-2 border-b border-border pb-6">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Privacy Policy
        </h1>
        <p className="text-sm text-muted-foreground">Alphy, Inc. &middot; Last updated 2025</p>
      </header>

      <div className="mt-8 max-w-[68ch] space-y-7 text-sm leading-7 text-foreground/90 sm:text-[15px]">
        {POLICY_SECTIONS.map(({ heading, paragraphs }) => (
          <section key={heading} className="space-y-2.5">
            <h2 className="font-serif text-xl font-semibold text-foreground">{heading}</h2>
            {paragraphs.map((text) => <p key={text}>{text}</p>)}
          </section>
        ))}

        <address className="not-italic rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">Alphy, Inc.</p>
          <p>651 N Broad St, Suite 201, Middletown, Delaware, US</p>
          <p className="mt-1">
            <a href="mailto:support@alphy.app" className="font-medium text-foreground underline underline-offset-4 hover:text-primary">
              support@alphy.app
            </a>
          </p>
        </address>
      </div>
    </article>
  )
}

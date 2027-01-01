import * as React from 'react'
import type { Metadata } from 'next'

import '@/globals.css'
import { API_URL, SITE_URL } from '@/lib/config'
import { AppProviders } from '@/providers/app-providers'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Alphy: Transcribe, summarize, and question audio & video',
    template: '%s | Alphy',
  },
  description:
    'Turn YouTube videos, X Spaces, podcasts, Twitch VODs, and audio uploads into structured summaries, searchable transcripts, and cited answers.',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: '32x32' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-96x96.png', sizes: '96x96', type: 'image/png' },
    ],
    apple: [{ url: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    siteName: 'Alphy',
    url: SITE_URL,
    title: 'Alphy: Transcribe, summarize, and question audio & video',
    description:
      'Turn YouTube videos, X Spaces, podcasts, Twitch VODs, and audio uploads into structured summaries, searchable transcripts, and cited answers.',
    images: [
      {
        url: '/img/ALPHY_PREVIEW.png',
        width: 1200,
        height: 630,
        alt: 'Alphy',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Alphy: Transcribe, summarize, and question audio & video',
    description:
      'Turn YouTube videos, X Spaces, podcasts, Twitch VODs, and audio uploads into structured summaries, searchable transcripts, and cited answers.',
    images: ['/img/ALPHY_PREVIEW.png'],
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href={API_URL} crossOrigin="anonymous" />
        <link rel="dns-prefetch" href={API_URL} />
        <link rel="preconnect" href="https://i.ytimg.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://i.ytimg.com" />
        <link rel="dns-prefetch" href="https://www.youtube.com" />
      </head>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}

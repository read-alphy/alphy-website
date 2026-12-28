import type { Metadata } from 'next'

import { WelcomeClient } from '@/components/auth/WelcomeClient'

export const metadata: Metadata = {
  title: 'Welcome — Alphy',
  description: 'Get started with Alphy.',
  robots: { index: false, follow: false },
}

export default function WelcomePage() {
  return <WelcomeClient />
}

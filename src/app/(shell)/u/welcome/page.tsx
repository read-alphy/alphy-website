import type { Metadata } from 'next'

import { WelcomeClient } from '@/components/auth/AuthFrame'

export const metadata: Metadata = {
  title: 'Welcome',
  description: 'Get started with Alphy.',
  robots: { index: false, follow: false },
}

export default function WelcomePage() {
  return <WelcomeClient />
}

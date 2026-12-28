import type { Metadata } from 'next'

import { PlansClient } from '@/components/plans/PlansClient'

export const metadata: Metadata = {
  title: 'Credits & Plans — Alphy',
  description:
    'Pay-per-use transcription credits ($5 per 5 hours) and optional Pro Pass for heavy listeners.',
}

export default function PlansPage() {
  return <PlansClient />
}

import type { Metadata } from 'next'

import { PlansClient } from '@/components/plans/PlansClient'
import { getOutcomePacks } from '@/lib/api/endpoints'

export const metadata: Metadata = {
  title: 'Plans & Credits',
  description:
    'Reading is free. Credit packs start at $5 for 10 hours of audio and never expire.',
}

export default async function PlansPage() {
  const catalog = await getOutcomePacks({ timeoutMs: 3500, next: { revalidate: 300 } }).catch(() => null)
  return <PlansClient packs={catalog?.packs} />
}

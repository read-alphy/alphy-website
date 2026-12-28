import type { Metadata } from 'next'

import { AccountClient } from '@/components/account/AccountClient'

export const metadata: Metadata = {
  title: 'Account — Alphy',
  description: 'Manage your Alphy account, credit balance, billing, and appearance.',
  robots: { index: false, follow: false },
}

export default function AccountPage() {
  return <AccountClient />
}

import type { Metadata } from 'next'

import { CheckoutSuccessClient } from '@/components/plans/CheckoutSuccessClient'

export const metadata: Metadata = {
  title: 'Checkout Complete',
  description: 'Your credits have been added to your Alphy account.',
  robots: { index: false, follow: false },
}

export default function CheckoutSuccessPage() {
  return <CheckoutSuccessClient />
}

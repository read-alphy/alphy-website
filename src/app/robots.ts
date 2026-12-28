import type { MetadataRoute } from 'next'

import { SITE_URL } from '@/lib/config'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/up/',
        '/myhub',
        '/account',
        '/history',
        '/plans/checkout/',
        '/u/',
        '/arc/createArc',
        '/arc/editArc/',
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}

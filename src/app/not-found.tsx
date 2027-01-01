import Link from 'next/link'

import { BrandLogo } from '@/components/shell/BrandLogo'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <div className="page flex min-h-dvh flex-col bg-background text-foreground">
      <Link href="/" aria-label="Alphy home" className="flex h-[var(--header-h)] w-fit items-center">
        <BrandLogo />
      </Link>
      <div className="flex flex-1 flex-col justify-center pb-24">
        <h1 className="text-[2.625rem] leading-none sm:text-[4rem]">
          Page not found. <span className="soft">404</span>
        </h1>
        <p className="mt-6 text-muted-foreground">This page does not exist, or the link is private.</p>
        <div className="mt-8 flex flex-wrap items-center gap-2.5">
          <Button asChild>
            <Link href="/">Go to Discover</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/explore">Browse Explore</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}

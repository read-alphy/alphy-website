import Link from 'next/link'

import { BrandLogo } from './BrandLogo'
import { ThemeMenu } from './ThemeMenu'

const LINKS = [
  ['/explore', 'Explore'],
  ['/explore?tab=arcs', 'Arcs'],
  ['/submit', 'Submit a recording'],
  ['/plans', 'Plans'],
  ['/about', 'About'],
  ['/privacypolicy', 'Privacy Policy'],
] as const

export function SiteFooter() {
  return (
    <footer className="charcoal">
      <div className="page flex flex-col gap-10 py-14 lg:flex-row lg:items-start lg:justify-between lg:py-20">
        <Link href="/" aria-label="Alphy home" className="self-start">
          <BrandLogo />
        </Link>
        <nav
          aria-label="Footer"
          className="grid grid-cols-2 gap-x-8 gap-y-1 text-[#b8b5b2] sm:flex sm:flex-wrap sm:gap-x-7"
        >
          {LINKS.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className="inline-flex min-h-10 items-center transition-colors hover:text-white"
            >
              {label}
            </Link>
          ))}
          <ThemeMenu className="hover:text-white" />
        </nav>
      </div>
    </footer>
  )
}

import { cn } from '@/lib/utils'

/** The Alphy A between two sound bars. It takes the text color. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" className={cn('size-7 shrink-0 fill-current', className)}>
      <path d="M14 3.5L5.2 23.5H8.9L10.9 18.8H17.1L19.1 23.5H22.8L14 3.5ZM12.1 15.8L14 11.2L15.9 15.8H12.1Z" />
      <rect x="2.5" y="12.5" width="2.2" height="6" rx="1.1" opacity="0.65" />
      <rect x="23.3" y="12.5" width="2.2" height="6" rx="1.1" opacity="0.65" />
    </svg>
  )
}

/** The mark on a purple tile, as in the browser tab. */
export function BrandTile({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#463cc3] text-white',
        className,
      )}
    >
      <BrandMark className="size-[70%]" />
    </span>
  )
}

export function BrandLogo() {
  return (
    <span className="flex items-center gap-2 text-[22px] leading-none">
      <BrandMark />
      Alphy
    </span>
  )
}

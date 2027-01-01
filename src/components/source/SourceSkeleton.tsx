import { Skeleton } from '@/components/ui/skeleton'

export function SourceSkeleton() {
  return (
    <div
      className="page flex flex-col lg:grid lg:grid-cols-[minmax(0,8fr)_minmax(21rem,4fr)] lg:gap-x-12 lg:pb-32 xl:gap-x-16"
      aria-busy="true"
      aria-label="Loading source"
    >
      <div className="min-w-0 pb-16 pt-6 lg:pt-7">
        <Skeleton className="mb-8 h-5 w-20 lg:mb-9" />
        <div className="space-y-4 pb-12 lg:pb-14">
          <Skeleton className="h-11 w-11/12 rounded-lg sm:h-14" />
          <Skeleton className="h-11 w-3/4 rounded-lg sm:h-14" />
          <div className="flex flex-wrap items-center gap-4 pt-2">
            {['w-24', 'w-16', 'w-32', 'w-20'].map((w) => (
              <Skeleton key={w} className={`h-5 ${w} rounded-md`} />
            ))}
          </div>
          <div className="flex flex-wrap gap-2 pt-3">
            {['w-24', 'w-28', 'w-24', 'w-24', 'w-24'].map((w, i) => (
              <Skeleton key={i} className={`h-[42px] ${w} rounded-md`} />
            ))}
          </div>
        </div>

        <Skeleton className="mb-6 h-11 w-full rounded-none" />

        <div className="space-y-3 rounded-xl bg-secondary px-5 py-7 sm:p-10">
          <Skeleton className="h-7 w-40" />
          {['w-full', 'w-11/12', 'w-5/6', 'w-10/12'].map((w) => (
            <Skeleton key={w} className={`h-5 ${w}`} />
          ))}
        </div>

        <div className="space-y-5 pt-10">
          {['w-2/3', 'w-1/2'].map((h) => (
            <div key={h} className="space-y-2.5 border-t border-border pt-4">
              <Skeleton className={`h-6 ${h}`} />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-11/12" />
              <Skeleton className="h-4 w-4/5" />
            </div>
          ))}
        </div>
      </div>

      <div className="hidden lg:mt-6 lg:flex lg:h-[calc(100dvh-var(--header-h)-3rem)] lg:flex-col lg:gap-4">
        <Skeleton className="aspect-video w-full shrink-0 rounded-xl" />
        <div className="flex flex-1 flex-col rounded-xl border border-input">
          <div className="border-b border-border p-4">
            <Skeleton className="h-6 w-32 rounded-md" />
          </div>
          <div className="flex-1 space-y-3 p-6">
            <Skeleton className="h-6 w-48" />
            {['w-full', 'w-full', 'w-10/12'].map((w, i) => (
              <Skeleton key={i} className={`h-12 ${w} rounded-lg`} />
            ))}
          </div>
          <div className="border-t border-border p-3">
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  )
}

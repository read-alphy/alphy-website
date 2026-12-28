import { Skeleton } from '@/components/ui/skeleton'

export function SourceSkeleton() {
  return (
    <div
      className="grid min-h-[calc(100dvh-3.5rem)] w-full grid-cols-[minmax(0,1fr)] lg:min-h-dvh lg:grid-cols-[minmax(0,1fr)_clamp(340px,32vw,480px)]"
      aria-busy="true"
      aria-label="Loading source"
    >
      <div className="min-w-0">
        <div className="mx-auto w-full max-w-[min(68ch,48rem)] space-y-6 px-5 pb-16 pt-6 sm:px-7 lg:pt-10 xl:px-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              {['w-20', 'w-28', 'w-16'].map((w) => (
                <Skeleton key={w} className={`h-5 ${w} rounded-md`} />
              ))}
            </div>
            <Skeleton className="h-9 w-11/12 rounded-lg" />
            <Skeleton className="h-9 w-3/4 rounded-lg" />
            <div className="flex flex-wrap gap-2 pt-2">
              {['w-28', 'w-24', 'w-8', 'w-8', 'w-8'].map((w, i) => (
                <Skeleton key={i} className={`h-8 ${w} rounded-md`} />
              ))}
            </div>
          </div>

          <Skeleton className="h-px w-full" />

          <div className="space-y-3 rounded-xl border border-border bg-card p-6">
            <Skeleton className="h-5 w-36" />
            {['w-full', 'w-11/12', 'w-5/6', 'w-10/12'].map((w) => (
              <Skeleton key={w} className={`h-4 ${w}`} />
            ))}
          </div>

          <div className="space-y-5 pt-2">
            {['w-2/3', 'w-1/2'].map((h) => (
              <div key={h} className="space-y-2.5">
                <Skeleton className={`h-6 ${h}`} />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-11/12" />
                <Skeleton className="h-4 w-4/5" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="hidden border-l border-border bg-card/40 lg:flex lg:flex-col">
        <div className="border-b border-border p-4">
          <Skeleton className="h-9 w-full rounded-lg" />
        </div>
        <div className="flex-1 space-y-3 p-4">
          <Skeleton className="h-4 w-32" />
          {['w-full', 'w-full', 'w-10/12'].map((w, i) => (
            <Skeleton key={i} className={`h-12 ${w} rounded-lg`} />
          ))}
        </div>
        <div className="border-t border-border p-4">
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      </div>
    </div>
  )
}

import { Skeleton } from '@/components/ui/skeleton'

export default function ResearchLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading research dossier"
      className="page space-y-10 pb-20 pt-10 sm:pb-32 sm:pt-16"
    >
      <div className="space-y-5">
        <div className="flex gap-2">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-5 w-16" />
        </div>
        <Skeleton className="h-12 w-4/5 max-w-2xl rounded-lg sm:h-14" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-44 w-full rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-56 w-full rounded-xl" />
    </div>
  )
}

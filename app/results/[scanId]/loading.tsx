import { Skeleton } from "@/components/ui/skeleton";

export default function ResultsLoading() {
  return (
    <div role="status" aria-label="Loading report" className="space-y-6 pt-10">
      <div className="space-y-3">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-9 w-80 max-w-full" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="grid rounded-2xl border bg-card lg:grid-cols-[auto_1fr_1.1fr]">
        <div className="grid place-items-center p-8"><Skeleton className="size-44 rounded-full" /></div>
        {[3, 6].map((rows) => (
          <div key={rows} className="flex flex-col justify-center gap-4 border-t p-8 lg:border-l lg:border-t-0">
            {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-5 w-full" />)}
          </div>
        ))}
      </div>
      <Skeleton className="h-36 w-full rounded-2xl" />
      <Skeleton className="h-96 w-full rounded-2xl" />
    </div>
  );
}

import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div role="status" aria-label="Loading dashboard" className="space-y-6 pt-10 sm:pt-14">
      <div className="flex flex-wrap items-end justify-between gap-5 pb-2">
        <div className="space-y-3">
          <Skeleton className="h-12 w-56" />
          <Skeleton className="h-6 w-64" />
        </div>
        <Skeleton className="h-11 w-36" />
      </div>
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-80 w-full rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </div>
  );
}

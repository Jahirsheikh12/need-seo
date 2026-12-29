import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div role="status" aria-label="Loading dashboard" className="space-y-10">
      <Skeleton className="h-12 w-56" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-36 w-full rounded-2xl" />
      <Skeleton className="h-80 w-full rounded-2xl" />
    </div>
  );
}

import { Skeleton } from "@/components/ui/skeleton";

export default function ResultsLoading() {
  return (
    <div role="status" aria-label="Loading report" className="space-y-12">
      <div className="space-y-4">
        <Skeleton className="h-10 w-96 max-w-full" />
        <Skeleton className="h-6 w-72 max-w-full" />
        <Skeleton className="h-11 w-full max-w-md" />
      </div>
      <Skeleton className="h-60 w-full rounded-2xl" />
      <Skeleton className="h-96 w-full rounded-2xl" />
    </div>
  );
}

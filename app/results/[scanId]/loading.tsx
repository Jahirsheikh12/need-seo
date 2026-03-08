import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function ResultsLoading() {
  return (
    <div className="animate-fade-up space-y-8 pt-8">
      <Skeleton className="h-5 w-32" />

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="sm:col-span-2 lg:col-span-1 accent-top-emerald">
          <CardHeader className="flex items-center justify-center py-8">
            <Skeleton className="size-32 rounded-full" />
          </CardHeader>
        </Card>
        {["border-l-4 border-l-red-500", "border-l-4 border-l-amber-500", "border-l-4 border-l-emerald-500"].map((border, i) => (
          <Card key={i} className={border}>
            <CardHeader className="space-y-3">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-10 w-14" />
            </CardHeader>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="space-y-2">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-56" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-80 w-full rounded-xl" />
        </CardContent>
      </Card>
    </div>
  );
}

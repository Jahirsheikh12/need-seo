/** Label/value rows for the settings pages. */
export function DetailList({ rows }: { rows: readonly (readonly [label: string, value: string])[] }) {
  return (
    <dl className="divide-y rounded-2xl border bg-card px-5 sm:px-6">
      {rows.map(([label, value]) => (
        <div key={label} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-4 text-sm">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 break-all font-medium">
            {label === "Plan" ? <span className="rounded-full bg-primary/12 px-3 py-1 text-xs font-semibold text-primary">{value}</span> : value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const GROUPS = [["worse", "Got worse", "text-bad"], ["better", "Got better", "text-good"], ["changed", "Also changed", ""]] as const;

/** What moved since the last audit. */
export function Changes({ changes, since }: { changes: { worse: string[]; better: string[]; changed?: string[] }; since: number }) {
  const total = GROUPS.reduce((sum, [key]) => sum + (changes[key]?.length ?? 0), 0);
  return (
    <section aria-labelledby="changes">
      <h2 id="changes" className="text-2xl">Since {new Date(since).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</h2>
      {total === 0 ? <p className="mt-2 text-muted-foreground">Nothing changed.</p> : (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {GROUPS.map(([key, label, tone]) => {
            const items = changes[key] ?? [];
            return items.length ? (
              <div key={key} className="rounded-2xl border bg-card p-5 sm:p-6">
                <h3 className={`text-lg ${tone}`}>{label} <span className="tabular-nums">{items.length}</span></h3>
                <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto">{items.map((item) => <li key={item} className="break-words">{item}</li>)}</ul>
              </div>
            ) : null;
          })}
        </div>
      )}
    </section>
  );
}

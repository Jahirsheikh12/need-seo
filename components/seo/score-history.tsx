import Link from "next/link";
import { cn } from "@/lib/utils";

export type HistoryPoint = { id: string; score: number; completedAt: number };

const day = (time: number) => new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** Scores over time on a fixed 0 to 100 scale. With `href`, every point opens its report. */
export function ScoreHistory({ points, href, current }: { points: HistoryPoint[]; href?: (id: string) => string; current?: string }) {
  if (points.length < 2) return null;
  const x = (i: number) => (i / (points.length - 1)) * 100;
  const last = points[points.length - 1];
  const mark = (point: HistoryPoint) => (
    <>
      <span className={cn("size-2.5 rounded-full border-2 border-card bg-primary transition-transform group-hover:scale-150 group-focus-visible:scale-150", point.id === current && "scale-150")} />
      <span className="pointer-events-none absolute bottom-full z-10 rounded-md bg-foreground px-2.5 py-1.5 text-sm whitespace-nowrap text-background opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
        {point.score} on {day(point.completedAt)}
      </span>
    </>
  );
  const spot = "group absolute grid size-6 -translate-1/2 place-items-center";
  return (
    <figure className="rounded-2xl border bg-card p-5 sm:p-7">
      <div className="grid grid-cols-[2rem_1fr_2.5rem] gap-x-3">
        <div aria-hidden className="-my-[7px] flex h-[calc(9rem+14px)] flex-col justify-between text-right text-sm leading-none text-muted-foreground tabular-nums"><span>100</span><span>50</span><span>0</span></div>
        <div className="relative h-36">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full overflow-visible">
            {[0, 50, 100].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} className="stroke-border" vectorEffect="non-scaling-stroke" />)}
            <polyline points={points.map(({ score }, i) => `${x(i)},${100 - score}`).join(" ")} fill="none" strokeWidth="2" strokeLinejoin="round" className="stroke-primary" vectorEffect="non-scaling-stroke" />
          </svg>
          {points.map((point, i) => {
            const at = { left: `${x(i)}%`, top: `${100 - point.score}%` };
            const label = `Score ${point.score} on ${day(point.completedAt)}`;
            return href
              ? <Link key={point.id} href={href(point.id)} aria-label={label} aria-current={point.id === current ? "page" : undefined} className={spot} style={at}>{mark(point)}</Link>
              : <span key={point.id} role="img" aria-label={label} className={spot} style={at}>{mark(point)}</span>;
          })}
        </div>
        <span aria-hidden className="relative"><span className="absolute -translate-y-1/2 font-display text-2xl tabular-nums" style={{ top: `${100 - last.score}%` }}>{last.score}</span></span>
      </div>
      <figcaption className="mt-4 flex justify-between pr-13 pl-11 text-sm text-muted-foreground"><span>{day(points[0].completedAt)}</span><span>{day(last.completedAt)}</span></figcaption>
    </figure>
  );
}

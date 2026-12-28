"use client";

import { useState } from "react";
import { Reveal } from "@/components/seo/motion";
import { ScanForm } from "@/components/seo/scan-form";
import { ScoreGauge, vars } from "@/components/seo/score";
import { cn } from "@/lib/utils";

const FINDINGS = [
  { at: 0.5, x: 32, y: 54, w: 196, h: 30, label: "Title too long", tone: "warn", tx: 238, ty: 60 },
  { at: 1.35, x: 32, y: 118, w: 150, h: 118, label: "Image has no alt text", tone: "bad", tx: 44, ty: 206 },
  { at: 1.8, x: 206, y: 130, w: 238, h: 68, label: "Readable paragraphs", tone: "good", tx: 304, ty: 206 },
  { at: 2.75, x: 32, y: 262, w: 412, h: 44, label: "No structured data", tone: "warn", tx: 44, ty: 314 },
] as const;
const FILL = { good: "fill-good", warn: "fill-warn", bad: "fill-bad" };
const STROKE = { good: "stroke-good", warn: "stroke-warn", bad: "stroke-bad" };

/** The page being audited. Its address bar follows whatever is typed into the scan form. */
function PageUnderAudit({ url, scanning }: { url: string; scanning: boolean }) {
  return (
    <div aria-hidden className="relative">
      <div className="overflow-hidden rounded-2xl border bg-card shadow-[0_24px_60px_-24px_rgb(0_0_0/0.25)]">
        <div className="flex items-center gap-3 border-b px-4 py-3">
          <span className="flex gap-1.5">
            {[0, 1, 2].map((i) => <span key={i} className="size-2.5 rounded-full bg-foreground/15" />)}
          </span>
          <span className="flex h-7 min-w-0 flex-1 items-center rounded-full bg-muted px-3 font-mono text-xs text-muted-foreground">
            <span className="truncate">{url || "https://yoursite.com"}</span>
            {scanning ? null : <span className="m-blink ml-0.5 h-3.5 w-px shrink-0 bg-primary" />}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">{scanning ? "Auditing…" : "Example"}</span>
        </div>

        <svg viewBox="0 0 476 350" fill="none" className="block w-full" style={vars({ "--loop": scanning ? "2.4s" : "8s" })}>
          <rect x="32" y="22" width="34" height="9" rx="4.5" className="fill-primary" />
          {[330, 372, 414].map((x) => <rect key={x} x={x} y="24" width="30" height="6" rx="3" className="fill-foreground/12" />)}
          <rect x="38" y="60" width="184" height="18" rx="6" className="fill-foreground/70" />
          <rect x="38" y="92" width="250" height="8" rx="4" className="fill-foreground/12" />
          <g>
            <rect x="38" y="124" width="138" height="106" rx="10" className="fill-primary/12" />
            <circle cx="146" cy="150" r="11" className="fill-warn/70" />
            <path d="M38 208l38-40 26 27 18-17 56 44a10 10 0 0 1-10 8H48a10 10 0 0 1-10-10z" className="fill-primary/55" />
          </g>
          {[226, 210, 218, 132].map((w, i) => <rect key={i} x="212" y={136 + i * 15} width={w} height="7" rx="3.5" className="fill-foreground/12" />)}
          <rect x="212" y="206" width="84" height="24" rx="12" className="fill-foreground/70" />
          {[38, 176, 314].map((x) => <rect key={x} x={x} y="268" width="124" height="32" rx="8" className="fill-foreground/7" />)}

          <g key={String(scanning)} className="m-beam" style={vars({ "--travel": "350px" })}>
            <rect x="0" y="-46" width="476" height="46" className="fill-primary/10" />
            <rect x="0" y="-2" width="476" height="2.5" className="fill-primary" />
          </g>

          {scanning
            ? null
            : FINDINGS.map(({ at, x, y, w, h, label, tone, tx, ty }) => (
                <g key={label}>
                  <rect x={x} y={y} width={w} height={h} rx="9" strokeWidth="2" strokeDasharray="5 5" className={cn("m-mark", STROKE[tone])} style={vars({ "--d": `${at}s` })} />
                  <g className="m-mark" style={vars({ "--d": `${at + 0.08}s` })}>
                    <rect x={tx} y={ty} width={label.length * 5.9 + 32} height="24" rx="12" className="fill-popover stroke-border" />
                    <circle cx={tx + 13} cy={ty + 12} r="4" className={FILL[tone]} />
                    <text x={tx + 23} y={ty + 16} fontSize="11.5" className="fill-popover-foreground font-sans font-semibold">{label}</text>
                  </g>
                </g>
              ))}
        </svg>
      </div>

      <div className="m-pop absolute -bottom-8 right-3 rounded-2xl border bg-popover p-3 shadow-[0_16px_40px_-16px_rgb(0_0_0/0.35)] sm:-right-5" style={vars({ "--d": "0.9s" })}>
        {scanning ? <span className="m-shimmer block size-24 rounded-full bg-muted" /> : <ScoreGauge score={72} className="size-24 text-[0.7rem]" />}
      </div>
    </div>
  );
}

export function HeroScanner({ children }: { children: React.ReactNode }) {
  const [url, setUrl] = useState("");
  const [scanning, setScanning] = useState(false);

  return (
    <section className="grid items-center gap-14 pb-24 pt-14 sm:pt-20 lg:grid-cols-[1fr_1.05fr] lg:gap-16 lg:pb-28">
      <div className="min-w-0">
        {children}
        <div id="scan" className="m-rise mt-8 max-w-xl" style={vars({ "--d": "160ms" })}>
          <ScanForm onUrlChange={setUrl} onPendingChange={setScanning} />
        </div>
      </div>
      <Reveal className="min-w-0 pb-8">
        <div className="m-rise" style={vars({ "--d": "120ms", "--rise": "28px" })}>
          <PageUnderAudit url={url} scanning={scanning} />
        </div>
      </Reveal>
    </section>
  );
}

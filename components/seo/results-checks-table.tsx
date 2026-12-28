"use client";

import { useMemo, useState } from "react";
import type { CheckCategory, CheckResult, Severity } from "@/lib/contracts";
import { PillTrack } from "@/components/seo/motion";
import { SeverityChip, bySeverity } from "@/components/seo/score";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const FILTERS: { value: Severity | "ALL"; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "CRITICAL", label: "Critical" },
  { value: "WARNING", label: "Warning" },
  { value: "GOOD", label: "Good" },
];

export function ResultsChecksTable({ checks }: { checks: CheckResult[] }) {
  const [severity, setSeverity] = useState<Severity | "ALL">("ALL");
  const [category, setCategory] = useState<CheckCategory | "ALL">("ALL");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    return checks.filter((check) => {
      if (severity !== "ALL" && check.severity !== severity) return false;
      if (category !== "ALL" && check.category !== category) return false;
      if (!query.trim()) return true;
      return `${check.title} ${check.description} ${check.recommendation}`.toLowerCase().includes(query.toLowerCase());
    }).sort(bySeverity);
  }, [checks, severity, category, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <PillTrack active={severity} role="group" aria-label="Filter by severity" className="max-w-full self-start overflow-x-auto rounded-full border bg-background px-1">
          {FILTERS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              data-pill
              data-active={severity === value}
              aria-pressed={severity === value}
              onClick={() => setSeverity(value)}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 text-sm font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary data-[active=true]:text-primary sm:gap-1.5 sm:px-4"
            >
              {label}
              <span className="text-xs tabular-nums opacity-70">{value === "ALL" ? checks.length : checks.filter((check) => check.severity === value).length}</span>
            </button>
          ))}
        </PillTrack>
        <Select value={category} onValueChange={(v) => setCategory(v as CheckCategory | "ALL")}>
          <SelectTrigger aria-label="Filter by category" className="w-full data-[size=default]:h-10 lg:ml-auto lg:w-44"><SelectValue placeholder="Filter by category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All categories</SelectItem>
            <SelectItem value="meta">Meta</SelectItem>
            <SelectItem value="content">Content</SelectItem>
            <SelectItem value="technical">Technical</SelectItem>
            <SelectItem value="performance">Performance</SelectItem>
            <SelectItem value="accessibility">Accessibility</SelectItem>
            <SelectItem value="social">Social</SelectItem>
          </SelectContent>
        </Select>
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search checks…" aria-label="Search checks" className="h-10 lg:w-56" />
      </div>
      <p aria-live="polite" className="text-sm text-muted-foreground">{filtered.length} checks shown</p>
      <div className="overflow-x-auto rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/60 hover:bg-muted/60">
              <TableHead>Check</TableHead>
              <TableHead>Severity</TableHead>
              <TableHead className="hidden md:table-cell">Category</TableHead>
              <TableHead className="hidden md:table-cell">Impact</TableHead>
              <TableHead className="hidden sm:table-cell">Recommendation</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody key={`${severity}-${category}`} className="m-fade">
            {filtered.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="py-12 text-center text-muted-foreground">No checks match these filters.</TableCell></TableRow>
            ) : null}
            {filtered.map((check) => (
              <TableRow key={check.key} className="transition-colors hover:bg-accent/50">
                <TableCell className="whitespace-normal font-medium">
                  {check.title}
                  <p className="mt-1 text-sm font-normal text-muted-foreground sm:hidden">{check.recommendation}</p>
                </TableCell>
                <TableCell><SeverityChip severity={check.severity} /></TableCell>
                <TableCell className="hidden capitalize text-muted-foreground md:table-cell">{check.category}</TableCell>
                <TableCell className="hidden text-sm tabular-nums md:table-cell">{check.scoreImpact}</TableCell>
                <TableCell className="hidden max-w-80 sm:table-cell whitespace-normal text-sm text-muted-foreground">{check.recommendation}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import type { CheckCategory, CheckResult, Severity } from "@/lib/contracts";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

function severityVariant(severity: string): "default" | "secondary" | "destructive" | "outline" {
  if (severity === "CRITICAL") return "destructive";
  if (severity === "WARNING") return "secondary";
  return "default";
}

export function ResultsChecksTable({ checks }: { checks: CheckResult[] }) {
  const [severity, setSeverity] = useState<Severity | "ALL">("ALL");
  const [category, setCategory] = useState<CheckCategory | "ALL">("ALL");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    return checks.filter((check) => {
      if (severity !== "ALL" && check.severity !== severity) return false;
      if (category !== "ALL" && check.category !== category) return false;
      if (!query.trim()) return true;
      const haystack = `${check.title} ${check.description} ${check.recommendation}`.toLowerCase();
      return haystack.includes(query.toLowerCase());
    });
  }, [checks, severity, category, query]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        <Select value={severity} onValueChange={(value) => setSeverity(value as Severity | "ALL")}>
          <SelectTrigger>
            <SelectValue placeholder="Filter by severity" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All severities</SelectItem>
            <SelectItem value="CRITICAL">Critical</SelectItem>
            <SelectItem value="WARNING">Warning</SelectItem>
            <SelectItem value="GOOD">Good</SelectItem>
          </SelectContent>
        </Select>

        <Select value={category} onValueChange={(value) => setCategory(value as CheckCategory | "ALL")}>
          <SelectTrigger>
            <SelectValue placeholder="Filter by category" />
          </SelectTrigger>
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

        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search checks"
        />
      </div>

      <p className="text-xs text-slate-500">{filtered.length} checks shown</p>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Check</TableHead>
            <TableHead>Severity</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Impact</TableHead>
            <TableHead>Recommendation</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtered.map((check) => (
            <TableRow key={check.key}>
              <TableCell className="font-medium">{check.title}</TableCell>
              <TableCell>
                <Badge variant={severityVariant(check.severity)}>{check.severity}</Badge>
              </TableCell>
              <TableCell>{check.category}</TableCell>
              <TableCell>{check.scoreImpact}</TableCell>
              <TableCell className="max-w-80 whitespace-normal text-slate-600">{check.recommendation}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

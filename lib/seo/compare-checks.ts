import type { CheckResult } from "@/lib/contracts";

/** What was fixed and what broke on one page between two audits. */
export function compareChecks(before: CheckResult[], after: CheckResult[]): { worse: string[]; better: string[] } {
  const old = new Map(before.map((check) => [check.key, check]));
  const worse: string[] = [];
  const better: string[] = [];
  for (const check of after) {
    const was = old.get(check.key);
    // A check that didn't exist last time says nothing about the page
    if (!was || was.scoreImpact === check.scoreImpact) continue;
    if (check.scoreImpact > was.scoreImpact) worse.push(`${check.recommendation} (−${check.scoreImpact - was.scoreImpact})`);
    else better.push(check.scoreImpact === 0 ? `${check.title} (+${was.scoreImpact})` : `${check.title}, partly (+${was.scoreImpact - check.scoreImpact})`);
  }
  return { worse, better };
}

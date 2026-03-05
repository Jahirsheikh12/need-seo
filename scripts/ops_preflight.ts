import { evaluateCurrentOpsPreflight, type PreflightTarget } from "../lib/ops-preflight";

function parseTarget(raw: string | undefined): PreflightTarget {
  return raw === "staging" ? "staging" : "production";
}

const target = parseTarget(process.argv[2]);
const snapshot = evaluateCurrentOpsPreflight(target);

console.log(`Ops Preflight (${target})`);
console.log(`Generated At: ${new Date(snapshot.generatedAt).toISOString()}`);
console.log(`Status: ${snapshot.ok ? "PASS" : "FAIL"}`);
console.log(
  `Summary: pass=${snapshot.summary.pass} warn=${snapshot.summary.warn} fail=${snapshot.summary.fail}`,
);
console.log("");

for (const check of snapshot.checks) {
  const marker = check.status === "pass" ? "[PASS]" : check.status === "warn" ? "[WARN]" : "[FAIL]";
  console.log(`${marker} ${check.key}: ${check.message}`);
  if (check.hint) {
    console.log(`  hint: ${check.hint}`);
  }
}

if (!snapshot.ok) {
  console.error("");
  console.error("Blocking checks:");
  for (const blocker of snapshot.blockers) {
    console.error(`- ${blocker}`);
  }
  process.exitCode = 1;
}

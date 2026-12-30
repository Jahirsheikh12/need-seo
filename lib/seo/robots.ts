type Rule = { allow: boolean; path: string };
type Group = { agents: string[]; rules: Rule[] };

/** Whether a robots.txt pattern matches. `*` is any text, a final `$` is the end of the address. */
function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith("$");
  const parts = (anchored ? pattern.slice(0, -1) : pattern).split("*");
  if (!path.startsWith(parts[0])) return false;
  // Plain searches, not a regular expression: a hostile robots.txt can't make this slow
  let at = parts[0].length;
  for (const part of parts.slice(1, anchored ? -1 : undefined)) {
    const found = path.indexOf(part, at);
    if (found < 0) return false;
    at = found + part.length;
  }
  if (!anchored) return true;
  const last = parts.length > 1 ? parts[parts.length - 1] : "";
  return parts.length > 1 ? path.length - last.length >= at && path.endsWith(last) : at === path.length;
}

function parseGroups(text: string): Group[] {
  const groups: Group[] = [];
  let open = false; // agent lines in a row share one group
  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.split("#")[0];
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (field === "user-agent") {
      if (!open) groups.push({ agents: [], rules: [] });
      groups[groups.length - 1].agents.push(value.toLowerCase());
      open = true;
    } else if (field === "allow" || field === "disallow") {
      open = false;
      if (groups.length && value) groups[groups.length - 1].rules.push({ allow: field === "allow", path: value });
    }
  }
  return groups;
}

/** Answers "may this crawler read this path?" the way Google does: the longest matching rule wins, and a tie allows. */
export function robotsRules(text: string): (agent: string, path: string) => boolean {
  const groups = parseGroups(text);
  return (agent, path) => {
    const name = agent.toLowerCase();
    const own = groups.filter(({ agents }) => agents.includes(name));
    const rules = (own.length ? own : groups.filter(({ agents }) => agents.includes("*"))).flatMap((group) => group.rules);
    let best: Rule | undefined;
    for (const rule of rules) {
      if (!matches(rule.path, path)) continue;
      if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) best = rule;
    }
    return best?.allow ?? true;
  };
}

export function sitemapsIn(text: string): string[] {
  return text.split(/\r\n|\r|\n/).filter((line) => /^\s*sitemap\s*:/i.test(line)).map((line) => line.slice(line.indexOf(":") + 1).trim());
}

/** Crawlers that decide whether AI answers can quote a page. Training-only crawlers are left out: blocking those is a fair choice. */
export const AI_CRAWLERS = [
  ["OAI-SearchBot", "ChatGPT"],
  ["Claude-SearchBot", "Claude"],
  ["PerplexityBot", "Perplexity"],
] as const;

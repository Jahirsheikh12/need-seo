import { and, eq, like } from "drizzle-orm";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { authAccount } from "@/lib/db/schema";
import { SEARCH_CONSOLE_SCOPE } from "@/lib/search-console-scope";

const API = "https://www.googleapis.com/webmasters/v3";
const DAYS = 28;

type Row = { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number };
export type SearchRow = { query: string; page: string; clicks: number; impressions: number; position: number };
export type SearchData =
  | { state: "not-connected" }
  | { state: "error"; message: string }
  | { state: "no-property" }
  | { state: "ready"; from: string; to: string; totals?: Omit<Row, "keys">; top: SearchRow[]; close: SearchRow[] };

/** The property that covers a site: the whole domain first, then the exact address. */
export function pickProperty(properties: { siteUrl: string; permissionLevel?: string }[], siteUrl: string): string | undefined {
  const site = new URL(siteUrl);
  const readable = properties.filter(({ permissionLevel }) => permissionLevel !== "siteUnverifiedUser").map((property) => property.siteUrl);
  const domain = readable
    .filter((property) => property.startsWith("sc-domain:"))
    .filter((property) => site.hostname === property.slice(10) || site.hostname.endsWith(`.${property.slice(10)}`))
    .sort((a, b) => b.length - a.length)[0];
  return domain ?? readable.find((property) => property === `${site.origin}/`);
}

/** Searches where the page is almost on page one, most seen first. */
export function closeToPageOne(rows: SearchRow[]): SearchRow[] {
  return rows.filter(({ position }) => position > 5 && position <= 15).sort((a, b) => b.impressions - a.impressions).slice(0, 10);
}

async function accessToken(userId: string): Promise<string | undefined> {
  const db = await getDb();
  const [account] = await db
    .select({ id: authAccount.id })
    .from(authAccount)
    .where(and(eq(authAccount.userId, userId), eq(authAccount.providerId, "google"), like(authAccount.scope, `%${SEARCH_CONSOLE_SCOPE}%`)));
  if (!account) return undefined;
  const auth = await getAuth();
  return (await auth.api.getAccessToken({ body: { accountId: account.id, userId } })).accessToken;
}

const day = (daysAgo: number) => new Date(Date.now() - daysAgo * 24 * 60 * 60_000).toISOString().slice(0, 10);

/** A site's last 28 days in Google Search, for the pages under `siteUrl`. */
export async function searchData(userId: string, siteUrl: string): Promise<SearchData> {
  try {
    const token = await accessToken(userId);
    if (!token) return { state: "not-connected" };
    const call = async <T>(path: string, body?: unknown): Promise<T> => {
      const response = await fetch(`${API}${path}`, {
        method: body ? "POST" : "GET",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) throw new Error(`Search Console answered ${response.status}`);
      return (await response.json()) as T;
    };

    const { siteEntry = [] } = await call<{ siteEntry?: { siteUrl: string; permissionLevel?: string }[] }>("/sites");
    const property = pickProperty(siteEntry, siteUrl);
    if (!property) return { state: "no-property" };

    // Google needs about two days to finish a day's numbers
    const range = { startDate: day(DAYS + 2), endDate: day(3) };
    // A domain property also covers other subdomains
    const onlyThisSite = property.startsWith("sc-domain:")
      ? { dimensionFilterGroups: [{ filters: [{ dimension: "page", operator: "contains", expression: `//${new URL(siteUrl).host}/` }] }] }
      : {};
    const query = (extra: object) => call<{ rows?: Row[] }>(`/sites/${encodeURIComponent(property)}/searchAnalytics/query`, { ...range, ...onlyThisSite, ...extra });
    const [totals, detail] = await Promise.all([query({}), query({ dimensions: ["query", "page"], rowLimit: 1_000 })]);
    const rows = (detail.rows ?? []).map(({ keys = [], clicks, impressions, position }) => ({ query: keys[0], page: keys[1], clicks, impressions, position }));
    return { state: "ready", from: range.startDate, to: range.endDate, totals: totals.rows?.[0], top: rows.slice(0, 10), close: closeToPageOne(rows) };
  } catch (error) {
    console.error("Search Console:", error);
    return { state: "error", message: "Google didn't send the numbers. Connect again if this keeps happening." };
  }
}

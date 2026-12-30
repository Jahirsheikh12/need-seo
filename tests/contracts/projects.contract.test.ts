import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { NextRequest } from "next/server";
import { PATCH as patchProject, DELETE as deleteRoute } from "../../app/api/projects/[projectId]/route";
import { POST as createRoute } from "../../app/api/projects/route";
import { enqueueDueProjects, enqueueSiteAudit, runNextJob } from "../../lib/async-jobs";
import { getAuth } from "../../lib/auth";
import type { Project, SiteReport } from "../../lib/contracts";
import { toCsv } from "../../lib/csv";
import { runBulk } from "../../lib/page-runs";
import { closeToPageOne, pickProperty } from "../../lib/search-console";
import { compareChecks } from "../../lib/seo/compare-checks";
import { auditSite, compareSites } from "../../lib/seo/site";
import {
  createProject, getAsyncJob, getOrCreateUser, getProject, getUsage, listPageHistory, listProjects, listScansByUser, listSiteAudits,
  reserveUsage, saveScan, updateProject, updateUserPlan,
} from "../../lib/store";
import { auditReport, resetDb } from "./db";

const S = "https://1.1.1.1/";
const page = (title: string, body = "", head = "") => `<!doctype html><html><head><title>${title}</title>${head}</head><body>${body}</body></html>`;
const link = (path: string) => `<a href="${path}">x</a>`;

const realFetch = globalThis.fetch;
const realLog = console.log;
afterEach(() => {
  globalThis.fetch = realFetch;
  console.log = realLog;
});

type Site = Record<string, string | { status: number; location?: string }>;
function serve(site: Site) {
  const visits: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const path = String(input).replace(S, "/");
    visits.push(path);
    const found = site[path] ?? { status: 404 };
    if (typeof found === "string") return new Response(found, { headers: { "content-type": path.endsWith(".xml") ? "text/xml" : "text/html" } });
    return new Response(null, { status: found.status, headers: found.location ? { location: found.location } : {} });
  }) as typeof fetch;
  return visits;
}

const SITE: Site = {
  "/": page("Home", link("/a") + link("/b") + link("/gone") + link("/moved") + link("/private/x") + link("/file.pdf") + link("/a?utm_source=x")),
  "/a": page("Same"),
  "/b": page("Same", link("/copy")),
  "/copy": page("Same", "", '<link rel="canonical" href="/a">'),
  "/moved": { status: 301, location: "/b" },
  "/orphan": page("Orphan"),
  "/hidden": page("Hidden", "", '<meta name="robots" content="noindex">'),
  "/robots.txt": "User-agent: *\nDisallow: /private/\nSitemap: https://1.1.1.1/index.xml",
  "/index.xml": "<sitemapindex><sitemap><loc>https://1.1.1.1/pages.xml</loc></sitemap></sitemapindex>",
  "/pages.xml": "<urlset><url><loc> https://1.1.1.1/orphan </loc></url><url><loc>https://1.1.1.1/hidden</loc></url><url><loc>https://other.example/</loc></url></urlset>",
};

describe("site audit", () => {
  it("reads pages from links and the sitemap, and finds site-wide problems", async () => {
    const visits = serve(SITE);
    const { report } = await auditSite(S, 50);
    expect(report.pages.map(({ url }) => url.replace(S, "/")).sort()).toEqual(["/", "/a", "/b", "/copy", "/hidden", "/orphan"]);
    expect(report.broken).toEqual([{ url: `${S}gone`, status: 404, from: [S] }]);
    expect(report.duplicateTitles).toEqual([{ text: "Same", urls: [`${S}a`, `${S}b`] }]);
    expect(report.orphans.sort()).toEqual([`${S}hidden`, `${S}orphan`]);
    expect(report.hiddenInSitemap).toEqual([`${S}hidden`]);
    expect(report.unread).toBe(0);
    expect(visits).not.toContain("/private/x");
    expect(visits).not.toContain("/file.pdf");
    expect(visits.filter((path) => path.startsWith("/a"))).toEqual(["/a"]);
  });

  it("stops at the limit, says how much is left, and then claims no orphans", async () => {
    serve(SITE);
    const { report } = await auditSite(S, 2);
    expect(report.pages).toHaveLength(2);
    expect(report.unread).toBeGreaterThan(0);
    expect(report.orphans).toEqual([]);
  });

  it("tries a failing page twice before calling it broken", async () => {
    const visits = serve({ "/": page("Home", link("/slow")), "/slow": { status: 503 } });
    const { report } = await auditSite(S, 10);
    expect(report.broken).toEqual([{ url: `${S}slow`, status: 503, from: [S] }]);
    expect(visits.filter((path) => path === "/slow")).toHaveLength(2);
  });

  it("fails when the first page can't be opened", async () => {
    serve({});
    await expect(auditSite(S, 5)).rejects.toThrow("no page at this address");
  });

  it("says what got worse and better", () => {
    const at = (critical: string[], title: string, broken: string[]): SiteReport => ({
      url: S, broken: broken.map((url) => ({ url, status: 404, from: [] })), duplicateTitles: [], duplicateDescriptions: [], orphans: [], hiddenInSitemap: [], unread: 0,
      pages: [{ url: S, status: 200, score: 50, title, description: "", noindex: false, critical, linksIn: 0 }],
    });
    const before = { score: 80, report: at(["h1_exists"], "Old", []) };
    const after = { score: 60, report: at(["indexable"], "New", [`${S}x`]) };
    expect(compareSites(before, after)).toEqual({
      worse: ["The site score fell from 80 to 60.", `${S}x no longer opens.`, `${S} is now hidden from search.`],
      better: [`${S} has a main heading now.`],
      changed: [`${S} changed its title from "Old" to "New".`],
    });
    expect(compareSites(before, before)).toEqual({ worse: [], better: [], changed: [] });
  });
});

async function signUp(email: string) {
  const auth = await getAuth();
  const { user } = await auth.api.signUpEmail({ body: { name: "Person", email, password: "correct horse battery" } });
  const { headers } = await auth.api.signInEmail({ body: { email, password: "correct horse battery" }, returnHeaders: true });
  return { userId: user.id, cookie: headers.getSetCookie().map((value) => value.split(";")[0]).join("; ") };
}
const request = (cookie: string, method: string, body?: unknown) =>
  new NextRequest("http://localhost/api/projects", { method, headers: { cookie }, body: body === undefined ? undefined : JSON.stringify(body) });

async function project(userId: string, url = S): Promise<Project> {
  const created = await createProject(userId, url);
  if ("error" in created) throw new Error(created.error);
  return created.project;
}

describe("projects", () => {
  beforeEach(resetDb);

  it("starts an audit with a new project, within the plan's limits", async () => {
    console.log = () => {};
    const { userId, cookie } = await signUp("owner@example.com");
    expect((await createRoute(request("", "POST", { url: "1.1.1.1" }))).status).toBe(401);
    expect((await createRoute(request(cookie, "POST", { url: "not a site" }))).status).toBe(400);

    const response = await createRoute(request(cookie, "POST", { url: "1.1.1.1/some/page" }));
    expect(response.status).toBe(201);
    const saved = (await listProjects(userId))[0];
    expect(saved).toMatchObject({ url: S, weekly: false });
    expect((await getUsage(userId)).siteAuditsUsedThisMonth).toBe(1);
    expect((await createRoute(request(cookie, "POST", { url: "example.com" }))).status).toBe(409);

    serve(SITE);
    expect(await runNextJob("test", saved.jobId)).toBe("completed");
    expect((await listProjects(userId))[0].latest?.score).toBeGreaterThan(0);
  });

  it("keeps other people out, and weekly checks for paid plans", async () => {
    console.log = () => {};
    const owner = await signUp("owner@example.com");
    const stranger = await signUp("stranger@example.com");
    const { id } = await project(owner.userId);
    const params = { params: Promise.resolve({ projectId: id }) };

    expect((await deleteRoute(request(stranger.cookie, "DELETE"), params)).status).toBe(404);
    expect((await patchProject(request(owner.cookie, "PATCH", { weekly: true }), params)).status).toBe(403);
    await updateUserPlan(owner.userId, "PRO");
    expect((await patchProject(request(owner.cookie, "PATCH", { weekly: true }), params)).status).toBe(200);
    expect((await getProject(id))?.weekly).toBe(true);
    expect((await deleteRoute(request(owner.cookie, "DELETE"), params)).status).toBe(200);
    expect(await getProject(id)).toBeUndefined();
  });

  it("queues each due weekly check once, and none for free plans", async () => {
    await updateUserPlan("paid", "PRO");
    await getOrCreateUser("free");
    const due = await project("paid");
    const free = await project("free");
    await project("paid", "https://2.2.2.2/"); // next week
    for (const { id } of [due, free]) await updateProject(id, { weekly: true, nextCheckAt: Date.now() - 1 });

    const queued = await Promise.all([enqueueDueProjects(), enqueueDueProjects()]);
    expect(queued[0] + queued[1]).toBe(1);
    expect((await getProject(due.id))!.nextCheckAt).toBeGreaterThan(Date.now() + 6 * 24 * 60 * 60_000);
    expect((await getProject(free.id))!.jobId).toBeUndefined();
  });

  it("emails the owner only when a weekly check finds something worse", async () => {
    const emails: string[] = [];
    console.log = (text: string) => void emails.push(String(text));
    const { userId } = await signUp("owner@example.com");
    await updateUserPlan(userId, "PRO");
    const { id } = await project(userId);
    const check = async (site: Site) => {
      emails.length = 0;
      serve(site);
      await enqueueSiteAudit((await getProject(id))!, true);
      expect(await runNextJob("test", (await getProject(id))!.jobId)).toBe("completed");
      return emails.filter((text) => text.startsWith("[email]"));
    };

    expect(await check(SITE)).toEqual([]);
    expect(await check(SITE)).toEqual([]);
    const [email] = await check({ ...SITE, "/a": { status: 404 } });
    expect(email).toContain("To: owner@example.com");
    expect(email).toContain("1 new problem on 1.1.1.1");
    expect(email).toContain(`${S}a no longer opens.`);
    expect(await listSiteAudits(id, 10)).toHaveLength(3);
  });

  it("gives the use back when a site can't be read, but not for free weekly checks", async () => {
    await updateUserPlan("user-1", "PRO");
    const site = await project("user-1");
    serve({});
    await reserveUsage("user-1", "site");
    for (const weekly of [true, false]) {
      await enqueueSiteAudit(site, weekly);
      const { jobId } = (await getProject(site.id))!;
      for (let outcome = await runNextJob("test", jobId); outcome === "retried"; outcome = await runNextJob("test", jobId)) {
        const { saveAsyncJob } = await import("../../lib/store");
        await saveAsyncJob({ ...(await getAsyncJob(jobId!))!, nextRunAt: Date.now() });
      }
      expect((await getAsyncJob(jobId!))?.status).toBe("FAILED");
      expect((await getUsage("user-1")).siteAuditsUsedThisMonth).toBe(weekly ? 1 : 0);
    }
  });
});

describe("page history and exports", () => {
  beforeEach(resetDb);

  it("lists a page's scores oldest first, without failed audits or other people's", async () => {
    for (const user of ["user-1", "user-2"]) await getOrCreateUser(user);
    await saveScan(auditReport("new", "user-1", 3_000));
    await saveScan(auditReport("old", "user-1", 1_000));
    await saveScan({ ...auditReport("failed", "user-1", 2_000), status: "FAILED" });
    await saveScan(auditReport("theirs", "user-2", 2_000));
    expect((await listPageHistory("user-1", "https://example.com/")).map(({ id }) => id)).toEqual(["old", "new"]);
  });

  it("compares only checks both audits made", () => {
    const check = (key: string, scoreImpact: number) => ({ key, scoreImpact, category: "meta" as const, severity: "GOOD" as const, title: `T ${key}`, description: "", recommendation: `R ${key}` });
    expect(compareChecks([check("a", 10), check("b", 0), check("c", 5)], [check("a", 0), check("b", 4), check("c", 5), check("new", 9)]))
      .toEqual({ better: ["T a (+10)"], worse: ["R b (−4)"] });
  });

  it("doesn't count pages that couldn't be opened as finished", async () => {
    await getOrCreateUser("user-1");
    serve({ "/": page("Home") });
    const result = await runBulk("bulk-1", "user-1", [S, `${S}gone`]);
    expect(result).toMatchObject({ status: "PARTIAL", failedUrls: [`${S}gone`] });
    expect(result.reports).toHaveLength(1);
    expect(await listScansByUser("user-1")).toHaveLength(1);
  });

  it("writes CSV that a spreadsheet reads as text", () => {
    expect(toCsv([["=1+1", 'say "hi", ok', undefined, 5]])).toBe('\uFEFF\'=1+1,"say ""hi"", ok",,5\r\n');
  });
});

describe("Search Console", () => {
  it("picks the property that covers the site", () => {
    const own = ["sc-domain:example.com", "https://www.example.com/", "https://other.example/"].map((siteUrl) => ({ siteUrl }));
    expect(pickProperty(own, "https://www.example.com/")).toBe("sc-domain:example.com");
    expect(pickProperty(own.slice(1), "https://www.example.com/")).toBe("https://www.example.com/");
    expect(pickProperty(own, "https://notexample.com/")).toBeUndefined();
    expect(pickProperty([{ siteUrl: "sc-domain:example.com", permissionLevel: "siteUnverifiedUser" }], "https://example.com/")).toBeUndefined();
  });

  it("lists searches just outside the top, most seen first", () => {
    const row = (query: string, position: number, impressions: number) => ({ query, page: S, clicks: 0, position, impressions });
    expect(closeToPageOne([row("top", 2, 900), row("few", 8, 10), row("many", 12, 500), row("far", 40, 999)]).map(({ query }) => query)).toEqual(["many", "few"]);
  });
});

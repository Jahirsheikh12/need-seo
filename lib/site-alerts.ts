import type { Project, SiteAudit } from "@/lib/contracts";
import { sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { compareSites } from "@/lib/seo/site";
import { getEmail } from "@/lib/store";

const list = (items: string[]) => items.slice(0, 20).map((item) => `- ${item}`).join("\n") + (items.length > 20 ? `\n- and ${items.length - 20} more` : "");

/** Emails the owner when a weekly check found something worse than last time. */
export async function sendSiteAlert(project: Project, before: SiteAudit, after: SiteAudit): Promise<boolean> {
  const { worse, changed } = compareSites(before, after);
  const to = worse.length ? await getEmail(project.userId) : undefined;
  if (!to) return false;
  const site = new URL(project.url).hostname;
  await sendEmail({
    to,
    subject: worse.length === 1 ? `1 new problem on ${site}` : `${worse.length} new problems on ${site}`,
    text: [
      `This week's check of ${site} found:`,
      list(worse),
      ...(changed.length ? ["Also changed:", list(changed)] : []),
      `See the full report:\n${env.appUrl}/projects/${project.id}`,
      "You get this because weekly checks are on. Turn them off on the same page.",
    ].join("\n\n"),
  });
  return true;
}

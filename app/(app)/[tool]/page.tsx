import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TOOL_SPECS } from "@/components/seo/tool-specs";
import { ToolWorkbench } from "@/components/seo/tool-workbench";
import { getScan, listScansByUser } from "@/lib/store";
import { TOOL_CONFIG, type ToolSlug } from "@/lib/tools";
import { currentUserContext } from "@/lib/user-context";

type Props = { params: Promise<{ tool: string }>; searchParams: Promise<{ scanId?: string; url?: string }> };

const isTool = (value: string): value is ToolSlug => Object.hasOwn(TOOL_CONFIG, value);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tool } = await params;
  if (!isTool(tool)) return {};
  return { title: TOOL_CONFIG[tool].title, description: TOOL_SPECS[tool].lead, alternates: { canonical: `/${tool}` } };
}

/** Audits the AI search tool can score: the visitor's own, plus the one a report linked here with. */
async function auditedPages(scanId?: string) {
  const { user } = await currentUserContext();
  const scans = await listScansByUser(user.id);
  const linked = scanId && !scans.some((scan) => scan.scanId === scanId) ? await getScan(scanId) : undefined;
  return [...(linked ? [linked] : []), ...scans]
    .filter(({ status }) => status !== "FAILED")
    .slice(0, 50)
    .map(({ scanId: id, normalizedUrl, overallScore }) => ({ id, label: `${normalizedUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")} (score ${overallScore})` }));
}

export default async function ToolPage({ params, searchParams }: Props) {
  const [{ tool }, { scanId, url }] = await Promise.all([params, searchParams]);
  if (!isTool(tool)) notFound();

  const { lead, tip, fields } = TOOL_SPECS[tool];
  const scans = tool === "ai-suite" ? await auditedPages(scanId) : [];
  const address = fields.find(({ name, kind }) => kind === "urls" || (kind === "url" && name !== "image"));
  const prefill = {
    ...(address && typeof url === "string" ? { [address.name]: url } : {}),
    ...(scans.length ? { scan: scans.find(({ id }) => id === scanId)?.id ?? scans[0].id } : {}),
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      <header>
        <h1 className="text-4xl sm:text-5xl">{TOOL_CONFIG[tool].title}</h1>
        <p className="mt-4 max-w-2xl text-lg">{lead}</p>
      </header>
      <ToolWorkbench key={tool} slug={tool} prefill={prefill} scans={scans} />
      <aside className="max-w-2xl"><h2 className="text-xl">Worth knowing</h2><p className="mt-2">{tip}</p></aside>
    </div>
  );
}

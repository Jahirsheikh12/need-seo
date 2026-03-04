import { notFound } from "next/navigation";
import { ToolWorkbench } from "@/components/seo/tool-workbench";
import { TOOL_CONFIG, type ToolSlug } from "@/lib/tools";

export default async function ToolPage({
  params,
  searchParams,
}: {
  params: Promise<{ tool: string }>;
  searchParams: Promise<{ scanId?: string }>;
}) {
  const { tool } = await params;
  const { scanId } = await searchParams;

  if (!(tool in TOOL_CONFIG)) {
    notFound();
  }

  const slug = tool as ToolSlug;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold text-slate-900">{TOOL_CONFIG[slug].title}</h1>
        <p className="text-sm text-slate-600">{TOOL_CONFIG[slug].description}</p>
      </div>
      <ToolWorkbench slug={slug} initialScanId={scanId} />
    </div>
  );
}

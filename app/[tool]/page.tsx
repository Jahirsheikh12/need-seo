import { notFound } from "next/navigation";
import { ToolPanel } from "@/components/seo/tool-panels";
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

  return <ToolPanel slug={slug} initialScanId={scanId} />;
}

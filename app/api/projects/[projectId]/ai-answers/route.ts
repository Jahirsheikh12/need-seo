import { NextRequest, NextResponse } from "next/server";
import { AI_NOT_SET_UP, checkAiAnswers } from "@/lib/ai/engine";
import type { AiAnswerCheck } from "@/lib/contracts";
import { recordOpsEvent } from "@/lib/observability";
import { refuse, requireProject } from "@/lib/signed-in-route";
import { getOrCreateUser, reserveUsage, updateProject } from "@/lib/store";

const ROUTE = "/api/projects/[projectId]/ai-answers";
const MAX_QUESTIONS = 3;

/** Asks an AI model up to three questions and looks for the brand in its answers. Uses one AI credit. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const project = await requireProject(request, ROUTE, (await params).projectId, 5);
  if (project instanceof NextResponse) return project;

  const body = (await request.json().catch(() => ({}))) as { brand?: unknown; questions?: unknown };
  const brand = typeof body.brand === "string" ? body.brand.trim().slice(0, 80) : "";
  const questions = (Array.isArray(body.questions) ? body.questions : [])
    .filter((question): question is string => typeof question === "string")
    .map((question) => question.trim().slice(0, 300))
    .filter(Boolean)
    .slice(0, MAX_QUESTIONS);
  if (!brand) return refuse("Enter your brand's name.", 400);
  if (!questions.length) return refuse("Enter at least one question.", 400);

  const { aiPreferences } = await getOrCreateUser(project.userId);
  const reservation = await reserveUsage(project.userId, "ai");
  if (!reservation.ok) return refuse(`${reservation.reason}.`, 429);

  let aiAnswers: AiAnswerCheck;
  try {
    aiAnswers = await checkAiAnswers(project.url, brand, questions, aiPreferences);
    await updateProject(project.id, { aiAnswers });
  } catch (error) {
    await reservation.refund();
    const message = error instanceof Error ? error.message : "Unknown error";
    await recordOpsEvent({ route: ROUTE, event: "ai_answers_failed", level: "error", userId: project.userId, metadata: { projectId: project.id, message } });
    return message === AI_NOT_SET_UP ? refuse(message, 503) : refuse("The AI didn't answer, so this didn't use a credit. Try again in a minute.", 502);
  }
  return NextResponse.json({ aiAnswers });
}

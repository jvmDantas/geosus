import { NextResponse } from "next/server";
import { isDemoMode, runSummary } from "@/lib/triage/engine";
import { groqSummary } from "@/lib/triage/groq";
import { SummaryRequestSchema } from "@/lib/triage/schema";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = SummaryRequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ erro: "Entrada inválida." }, { status: 400 });
  return NextResponse.json(await runSummary(parsed.data, { demo: isDemoMode(), ai: groqSummary }));
}

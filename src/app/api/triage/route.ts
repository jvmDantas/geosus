import { NextResponse } from "next/server";
import { isDemoMode, runTriage } from "@/lib/triage/engine";
import { groqTriage } from "@/lib/triage/groq";
import { TriageRequestSchema } from "@/lib/triage/schema";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = TriageRequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ erro: "Entrada inválida." }, { status: 400 });
  return NextResponse.json(await runTriage(parsed.data, { demo: isDemoMode(), ai: groqTriage }));
}

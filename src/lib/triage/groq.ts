import { createGroq } from "@ai-sdk/groq";
import { generateText, Output } from "ai";
import type { SummaryAi, TriageAi } from "@/lib/triage/engine";
import { buildTriagePrompt, SUMMARY_SYSTEM_PROMPT, TRIAGE_SYSTEM_PROMPT } from "@/lib/triage/prompt";
import { TriageAiOutput } from "@/lib/triage/schema";

const TIMEOUT_MS = 15_000;

const RESERVA = "openai/gpt-oss-20b";

function modelo(id = process.env.GROQ_MODEL || "openai/gpt-oss-120b") {
  const groq = createGroq({ apiKey: process.env.GROQ_API_KEY });
  return groq(id);
}

// Limite de uso ou falha no modelo principal: tenta uma vez o modelo reserva.
export const groqTriage: TriageAi = (req) => triagem(req).catch(() => triagem(req, RESERVA));

const triagem = async (req: Parameters<TriageAi>[0], id?: string) => {
  const { output } = await generateText({
    model: modelo(id),
    instructions: TRIAGE_SYSTEM_PROMPT,
    prompt: buildTriagePrompt(req),
    output: Output.object({ schema: TriageAiOutput }),
    temperature: 0.1,
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(TIMEOUT_MS),
    providerOptions: { groq: { structuredOutputs: true, strictJsonSchema: true, reasoningEffort: "low" } },
  });
  return output;
};

export const groqSummary: SummaryAi = async (req) => {
  const respostas = req.turnos.map((t) => `- ${t.pergunta} → ${t.resposta}`).join("\n");
  const { text } = await generateText({
    model: modelo(),
    instructions: SUMMARY_SYSTEM_PROMPT,
    prompt: `Relato: """${req.relato}"""\n${respostas ? `Respostas:\n${respostas}` : "Sem perguntas adicionais."}`,
    temperature: 0.1,
    maxRetries: 1,
    abortSignal: AbortSignal.timeout(TIMEOUT_MS),
    providerOptions: { groq: { reasoningEffort: "low" } },
  });
  return text;
};

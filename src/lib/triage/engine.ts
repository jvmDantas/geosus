import { checkRedFlags, temSinalUrgente } from "@/lib/redflags";
import { cuidadosDoAlarme, cuidadosDoResultado } from "@/lib/triage/cuidados";
import { demoSummary, demoTriage } from "@/lib/triage/demo";
import {
  MAX_PERGUNTAS,
  TriageAiOutput,
  type SummaryRequest,
  type SummaryResponse,
  type TriageRequest,
  type TriageResponse,
  type Urgencia,
} from "@/lib/triage/schema";
import { removerDadosPessoais } from "@/lib/triage/text";

export type TriageAi = (req: TriageRequest) => Promise<unknown>;
export type SummaryAi = (req: SummaryRequest) => Promise<string>;

export function isDemoMode(env: Record<string, string | undefined> = process.env): boolean {
  return env.DEMO_MODE === "true" || !env.GROQ_API_KEY;
}

const FALHA: Extract<TriageResponse, { tipo: "resultado" }> = {
  tipo: "resultado",
  urgencia: "urgente",
  servico: "upa",
  justificativa: "Não foi possível avaliar com segurança; procure uma UPA.",
  demo: false,
};

function alarme(sinal: string, motivo: string, cvv?: boolean): TriageResponse {
  return { tipo: "alarme", sinal, motivo, ...(cvv ? { cvv: true } : {}), cuidados: cuidadosDoAlarme(sinal) };
}

function limpar(req: TriageRequest): TriageRequest {
  return {
    ...req,
    relato: removerDadosPessoais(req.relato),
    turnos: req.turnos.map((t) => ({ pergunta: t.pergunta, resposta: removerDadosPessoais(t.resposta) })),
  };
}

function cortar(texto: string, max: number): string {
  const t = texto.trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

/** Converte a saída bruta da IA em resposta segura. Qualquer inconsistência escala. */
export function posChecagem(bruto: unknown, turnosFeitos: number, demo: boolean, relato = ""): TriageResponse {
  const parsed = TriageAiOutput.safeParse(bruto);
  if (!parsed.success) return { ...FALHA, demo };
  const ai = parsed.data;

  if (ai.tipo === "pergunta") {
    const pergunta = ai.pergunta?.trim();
    if (!pergunta || turnosFeitos >= MAX_PERGUNTAS) return { ...FALHA, demo };
    const opcoes = (ai.opcoes ?? []).map((o) => cortar(o, 40)).filter(Boolean).slice(0, 4);
    return { tipo: "pergunta", pergunta: cortar(pergunta, 160), ...(opcoes.length >= 2 ? { opcoes } : {}) };
  }

  if (!ai.urgencia || !ai.servico) return { ...FALHA, demo };
  if (ai.urgencia === "emergencia" || ai.servico === "samu") {
    return alarme(
      "Situação que pode ser grave",
      cortar(ai.justificativa || "O que você descreveu pode precisar de atendimento de emergência.", 280),
    );
  }
  // Piso determinístico: sinal de urgência no relato não pode sair como "não urgente".
  const urgencia = ai.urgencia === "nao_urgente" && temSinalUrgente(relato) ? "urgente" : ai.urgencia;
  const subiu = urgencia !== ai.urgencia;
  // Nunca rebaixar: urgente não pode cair em USF.
  const servico = urgencia === "urgente" && ai.servico === "usf" ? "upa" : ai.servico;
  const cuidados = cuidadosDoResultado(ai.cuidado);
  return {
    tipo: "resultado",
    urgencia,
    servico,
    justificativa: subiu
      ? "O que você relatou precisa de avaliação hoje. Procure uma UPA."
      : cortar(ai.justificativa || "Procure o serviço indicado para avaliação.", 280),
    ...(cuidados ? { cuidados } : {}),
    demo,
  };
}

export async function runTriage(
  req: TriageRequest,
  opts: { demo: boolean; ai?: TriageAi },
): Promise<TriageResponse> {
  // O perfil entra no texto para que os sinais de alarme da gravidez valham mesmo sem a palavra no relato.
  const flag = checkRedFlags([req.gestante ? "gestante" : "", req.relato, ...req.turnos.map((t) => t.resposta)].join(" . "));
  if (flag) return alarme(flag.sinal, flag.motivo, flag.cvv);

  if (opts.demo || !opts.ai) {
    const vazio = { pergunta: null, opcoes: null, urgencia: null, servico: null, justificativa: null, cuidado: null };
    return posChecagem({ ...vazio, ...demoTriage(req) }, req.turnos.length, true, req.relato);
  }

  try {
    return posChecagem(await opts.ai(limpar(req)), req.turnos.length, false, req.relato);
  } catch {
    return FALHA;
  }
}

const ROTULO: Record<Urgencia, string> = {
  nao_urgente: "não urgente",
  urgente: "urgente",
  emergencia: "emergência",
};

export async function runSummary(
  req: SummaryRequest,
  opts: { demo: boolean; ai?: SummaryAi },
): Promise<SummaryResponse> {
  const limpo: SummaryRequest = {
    ...req,
    relato: removerDadosPessoais(req.relato),
    turnos: req.turnos.map((t) => ({ pergunta: t.pergunta, resposta: removerDadosPessoais(t.resposta) })),
  };
  const rodape = `Classificação sugerida pelo app: ${ROTULO[req.urgencia]} (não é diagnóstico)`;
  let corpo = demoSummary(limpo.relato, limpo.turnos);
  let demo = true;
  if (!opts.demo && opts.ai) {
    try {
      const texto = (await opts.ai(limpo)).trim();
      if (texto) {
        corpo = texto.split("\n").map((l) => l.trimEnd()).slice(0, 8).join("\n");
        demo = false;
      }
    } catch {
      // mantém o template determinístico
    }
  }
  return { resumo: `${corpo}\n${rodape}`, demo };
}

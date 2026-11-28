import { normalizar } from "@/lib/triage/text";
import type { CuidadoId, Servico, TriageRequest, Urgencia } from "@/lib/triage/schema";

interface Passo {
  pergunta: string;
  opcoes: string[];
  emergencia?: boolean;
}
interface CasoDemo {
  id: number;
  chaves: RegExp[];
  passos: Passo[];
  resultado: { urgencia: Urgencia; servico: Servico; justificativa: string; cuidado: CuidadoId | null };
}

const SIM_NAO = ["Sim", "Não", "Não sei"];

// Roteiros dos casos de docs/triage-test-cases.md (1–3 param nos sinais de alarme).
export const CASOS_DEMO: CasoDemo[] = [
  {
    id: 4,
    chaves: [/nariz (escorrendo|entupido)|coriza|garganta (arranhando|doendo|inflamada)|resfriado|gripe/],
    passos: [
      { pergunta: "Você está com febre?", opcoes: SIM_NAO },
      { pergunta: "Está com falta de ar?", opcoes: SIM_NAO },
    ],
    resultado: {
      urgencia: "nao_urgente",
      servico: "usf",
      justificativa: "Sintomas leves e recentes, sem febre nem falta de ar. A unidade de saúde da família pode avaliar.",
      cuidado: "resfriado",
    },
  },
  {
    id: 5,
    chaves: [/renovar.{0,20}receita|receita.{0,30}(acabou|venceu)|remedio de pressao/],
    passos: [{ pergunta: "Você está sentindo algum mal-estar agora?", opcoes: SIM_NAO }],
    resultado: {
      urgencia: "nao_urgente",
      servico: "usf",
      justificativa: "Renovação de receita sem sintomas é feita na unidade de saúde da família.",
      cuidado: null,
    },
  },
  {
    id: 6,
    chaves: [/cort(ei|ou|e)\b.{0,40}(mao|dedo|braco|perna|pe|faca|vidro)|corte (fundo|profundo)/],
    passos: [
      { pergunta: "O sangramento parou?", opcoes: ["Sim", "Não"] },
      { pergunta: "Você consegue mexer normalmente a parte machucada?", opcoes: SIM_NAO },
    ],
    resultado: {
      urgencia: "urgente",
      servico: "upa",
      justificativa: "Corte fundo pode precisar de ponto e de limpeza adequada. Procure atendimento hoje.",
      cuidado: "corte",
    },
  },
  {
    id: 7,
    chaves: [/febre/],
    passos: [
      { pergunta: "Teve manchas na pele ou algum sangramento (nariz, gengiva)?", opcoes: SIM_NAO },
      { pergunta: "Está vomitando?", opcoes: SIM_NAO },
      { pergunta: "Está conseguindo beber líquidos?", opcoes: ["Sim", "Pouco", "Não"] },
    ],
    resultado: {
      urgencia: "urgente",
      servico: "upa",
      justificativa: "Febre alta por vários dias com dor no corpo precisa de avaliação hoje.",
      cuidado: "febre",
    },
  },
  {
    id: 8,
    chaves: [/torci|torcao|torceu|entorse|virei o pe|nao consigo pisar/],
    passos: [{ pergunta: "Dá para ver osso ou o local está deformado?", opcoes: SIM_NAO }],
    resultado: {
      urgencia: "urgente",
      servico: "upa",
      justificativa: "Inchaço e dificuldade para pisar depois de uma torção precisam de avaliação hoje.",
      cuidado: "torcao",
    },
  },
  {
    id: 9,
    chaves: [/dor (de|na) barriga|dor abdominal|dor no estomago/],
    passos: [
      { pergunta: "Você está com febre?", opcoes: SIM_NAO },
      { pergunta: "A dor piora quando você anda ou se mexe?", opcoes: SIM_NAO },
      { pergunta: "Está vomitando?", opcoes: SIM_NAO },
    ],
    resultado: {
      urgencia: "urgente",
      servico: "upa",
      justificativa: "Dor de barriga localizada que piora ao andar precisa de avaliação hoje.",
      cuidado: "dor_abdominal",
    },
  },
  {
    id: 10,
    chaves: [/dor de cabeca|enxaqueca/],
    passos: [
      { pergunta: "A dor começou de repente e muito forte?", opcoes: SIM_NAO, emergencia: true },
      { pergunta: "Tem febre ou a nuca está dura?", opcoes: SIM_NAO },
      { pergunta: "Sua visão está normal?", opcoes: SIM_NAO },
    ],
    resultado: {
      urgencia: "nao_urgente",
      servico: "usf",
      justificativa: "Dor de cabeça há alguns dias, sem sinais de alerta. A unidade de saúde da família pode avaliar.",
      cuidado: "dor_cabeca",
    },
  },
];

const GENERICO: CasoDemo = {
  id: 0,
  chaves: [],
  passos: [{ pergunta: "Os sintomas estão piorando rápido?", opcoes: SIM_NAO }],
  resultado: {
    urgencia: "urgente",
    servico: "upa",
    justificativa: "Não foi possível avaliar com segurança neste modo; procure uma UPA.",
    cuidado: null,
  },
};

const RESPOSTA_DE_ALERTA = /^(sim|nao sei|talvez|acho que sim)\b/;

export type PassoDemo =
  | { tipo: "pergunta"; pergunta: string; opcoes: string[] }
  | ({ tipo: "resultado" } & CasoDemo["resultado"]);

export function demoTriage(req: TriageRequest): PassoDemo {
  const relato = normalizar(req.relato);
  const caso = CASOS_DEMO.find((c) => c.chaves.some((k) => k.test(relato))) ?? GENERICO;
  const n = req.turnos.length;
  // Sem IA não dá para interpretar respostas: "sim"/"não sei" em caso não urgente escala.
  // Em perguntas cujo "sim" é tranquilizador (ex.: "visão está normal?"), escala o que não for resposta tranquilizadora.
  const deAlerta = (t: { pergunta: string; resposta: string }) => {
    const r = normalizar(t.resposta);
    return /normal|consegu|parou/.test(normalizar(t.pergunta)) ? !/^(sim|normal|esta normal|consigo|parou)[.!]?$/.test(r) : RESPOSTA_DE_ALERTA.test(r);
  };
  if (caso.passos.some((p, i) => p.emergencia && req.turnos[i] && deAlerta(req.turnos[i]))) {
    return {
      tipo: "resultado",
      urgencia: "emergencia",
      servico: "samu",
      justificativa: "Suas respostas indicam um sinal que pode ser grave e precisa de atendimento imediato.",
      cuidado: null,
    };
  }
  if (n < caso.passos.length) {
    const { pergunta, opcoes } = caso.passos[n];
    return { tipo: "pergunta", pergunta, opcoes };
  }

  const alerta = req.turnos.some(deAlerta);
  if (caso.resultado.urgencia === "nao_urgente" && alerta) {
    return {
      tipo: "resultado",
      urgencia: "urgente",
      servico: "upa",
      justificativa: "Suas respostas indicam um sinal que merece avaliação hoje. Procure uma UPA.",
      cuidado: caso.resultado.cuidado,
    };
  }
  return { tipo: "resultado", ...caso.resultado };
}

export function demoSummary(relato: string, turnos: { pergunta: string; resposta: string }[]): string {
  const linhas = [`Queixa principal: ${relato.trim()}`, "Início: não informado separadamente (ver relato)"];
  if (turnos.length) {
    linhas.push("Informações relatadas:");
    turnos.forEach((t) => linhas.push(`• ${t.pergunta} ${t.resposta}`));
  }
  return linhas.join("\n");
}

import { z } from "zod";

export const URGENCIAS = ["nao_urgente", "urgente", "emergencia"] as const;
export const SERVICOS = ["usf", "upa", "hospital", "pediatria", "maternidade", "samu"] as const;
export const CUIDADOS = [
  "resfriado",
  "febre",
  "corte",
  "torcao",
  "dor_abdominal",
  "dor_cabeca",
  "vomito_diarreia",
] as const;

export type Urgencia = (typeof URGENCIAS)[number];
export type Servico = (typeof SERVICOS)[number];
export type CuidadoId = (typeof CUIDADOS)[number];
export type TipoUnidade = "usf" | "upa" | "hospital";
export type Perfil = "geral" | "trauma" | "pediatria" | "obstetricia";
export type NivelFila = "curta" | "media" | "longa";
export type ServicoFila = "clinica_geral" | "pediatria" | "obstetricia" | "trauma";

export const MAX_PERGUNTAS = 3;

export const TurnoSchema = z.object({
  pergunta: z.string().min(1).max(300),
  resposta: z.string().min(1).max(500),
});
export type Turno = z.infer<typeof TurnoSchema>;

export const TriageRequestSchema = z.object({
  relato: z.string().trim().min(3).max(1000),
  turnos: z.array(TurnoSchema).max(MAX_PERGUNTAS).default([]),
  idade: z.enum(["bebe", "crianca", "adulto", "idoso"]).optional(),
  gestante: z.boolean().optional(),
});
export type TriageRequest = z.infer<typeof TriageRequestSchema>;

export type TriageResponse =
  | { tipo: "alarme"; motivo: string; sinal: string; cvv?: boolean; cuidados?: string[] }
  | { tipo: "pergunta"; pergunta: string; opcoes?: string[] }
  | {
      tipo: "resultado";
      urgencia: Urgencia;
      servico: Servico;
      justificativa: string;
      cuidados?: string[];
      demo: boolean;
    };

export interface Unidade {
  id: string;
  nome: string;
  tipo: TipoUnidade;
  perfil: Perfil;
  endereco: string;
  bairro: string;
  lat: number;
  lng: number;
  horario: { "24h": true } | { dias: number[]; abre: string; fecha: string };
  fonte: string;
  verificado: boolean;
}

export interface UnitsResponse {
  unidade: Unidade;
  distanciaKm: number;
  abertaAgora: boolean;
  motivo: string;
  fallback?: string;
  comoChegarUrl: string;
  alternativas: Array<Pick<UnitsResponse, "unidade" | "distanciaKm">>;
}

export type QueueStatus =
  | { estado: "recente"; nivel: NivelFila; relatos: number; simulacao: boolean }
  | { estado: "historico"; nivel: NivelFila; simulacao: boolean }
  | { estado: "indisponivel" };

export const SummaryRequestSchema = z.object({
  relato: z.string().trim().min(3).max(1000),
  turnos: z.array(TurnoSchema).max(MAX_PERGUNTAS).default([]),
  urgencia: z.enum(URGENCIAS),
});
export type SummaryRequest = z.infer<typeof SummaryRequestSchema>;
export interface SummaryResponse {
  resumo: string;
  demo: boolean;
}

// Groq strict mode: objeto único, todos os campos obrigatórios, ausentes como null.
export const TriageAiOutput = z.object({
  tipo: z.enum(["pergunta", "resultado"]),
  pergunta: z.string().nullable(),
  opcoes: z.array(z.string()).nullable(),
  urgencia: z.enum(URGENCIAS).nullable(),
  servico: z.enum(SERVICOS).nullable(),
  justificativa: z.string().nullable(),
  cuidado: z.enum(CUIDADOS).nullable(),
});
export type TriageAiOutput = z.infer<typeof TriageAiOutput>;

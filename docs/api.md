# Contrato de API — GeoSUS

Todos os corpos JSON, validados com Zod no servidor. Tipos abaixo vão em `src/lib/triage/schema.ts` (e `src/lib/types.ts`) assim que o projeto for criado.

## Tipos
```ts
export type Urgencia = "nao_urgente" | "urgente" | "emergencia";
export type Servico = "usf" | "upa" | "hospital" | "pediatria" | "maternidade" | "samu";
export type TipoUnidade = "usf" | "upa" | "hospital";
export type Perfil = "geral" | "trauma" | "pediatria" | "obstetricia";
export type NivelFila = "curta" | "media" | "longa";
export type ServicoFila = "clinica_geral" | "pediatria" | "obstetricia" | "trauma";

export interface Turno { pergunta: string; resposta: string }

export interface TriageRequest {
  relato: string;            // 3..1000 chars
  turnos: Turno[];           // 0..3
  idade?: "bebe" | "crianca" | "adulto" | "idoso";
  gestante?: boolean;
}

export type TriageResponse =
  | { tipo: "alarme"; motivo: string; sinal: string; cvv?: boolean; cuidados?: string[] } // sinais de alarme (determinístico); cvv → mostrar também "CVV 188"
  | { tipo: "pergunta"; pergunta: string; opcoes?: string[] }            // opcoes: 2..4 respostas rápidas
  | { tipo: "resultado"; urgencia: Urgencia; servico: Servico; justificativa: string; cuidados?: string[]; demo: boolean };
// cuidados: orientações fixas de `lib/triage/cuidados.ts` (a IA só escolhe a categoria; nunca escreve o texto)

export interface Unidade {
  id: string; nome: string; tipo: TipoUnidade; perfil: Perfil;
  endereco: string; bairro: string; lat: number; lng: number;
  horario: { "24h": true } | { dias: number[]; abre: string; fecha: string }; // dias 0=dom
  fonte: string; verificado: boolean;
}

export interface UnitsResponse {
  unidade: Unidade;
  distanciaKm: number;          // Haversine, 1 casa decimal
  abertaAgora: boolean;
  motivo: string;               // gerado pelo código, ex.: "UPA aberta 24h mais próxima (2,3 km)"
  fallback?: string;            // ex.: "Nenhuma USF aberta agora; indicamos a UPA."
  comoChegarUrl: string;
  alternativas: Array<Pick<UnitsResponse, "unidade" | "distanciaKm">>; // até 2
}

export type QueueStatus =
  | { estado: "recente"; nivel: NivelFila; relatos: number; simulacao: boolean } // "N relatos nos últimos 30 min"
  | { estado: "historico"; nivel: NivelFila; simulacao: boolean }               // "Geralmente: …"
  | { estado: "indisponivel" };

export interface SummaryRequest { relato: string; turnos: Turno[]; urgencia: Urgencia }
export interface SummaryResponse { resumo: string; demo: boolean } // texto curto, sem diagnóstico
```

## Rotas

### `POST /api/triage`
Entrada `TriageRequest` → saída `TriageResponse`.
- Roda `checkRedFlags(relato + respostas)` primeiro; bateu → `alarme` (200).
- Se `turnos.length >= 3`, a IA é instruída a devolver `resultado` obrigatoriamente.
- Falha/timeout da IA → `{tipo:"resultado", urgencia:"urgente", servico:"upa", justificativa:"Não foi possível avaliar com segurança; procure uma UPA."}`.
- `urgencia === "emergencia"` → servidor converte para `alarme`.
- 400 se entrada inválida.

### `GET /api/units?servico=upa&lat=-7.12&lng=-34.86` ou `&bairro=Bancários`
Saída `UnitsResponse`. 400 sem origem; 404 se nada compatível (não deve ocorrer com fallback).
Parâmetro opcional `agora=ISO` para testes/demo.

### `GET /api/queue?unitId=…&servico=clinica_geral`
Saída `QueueStatus`.

### `POST /api/queue`
Entrada `{ unitId: string; servico: ServicoFila; nivel: NivelFila; deviceId: string }` (servidor faz hash).
Saídas: 201 `{ok:true}`; 429 `{erro:"Você já relatou esta unidade nos últimos 30 minutos."}`.

### (opcional, cortar primeiro) `POST /api/queue/text`
Entrada `{ texto: string }` → IA → `{ nivel: NivelFila }`.

### `POST /api/summary`
Entrada `SummaryRequest` → `SummaryResponse`.
Formato do resumo (máx. ~8 linhas):
```
Queixa principal: …
Início: …
Informações relatadas: • … • …
Classificação sugerida pelo app: urgente (não é diagnóstico)
```

## Schema Zod da saída da IA (triagem) — Groq strict mode
Strict mode da Groq (`openai/gpt-oss-120b`) exige **todos os campos `required`** e `additionalProperties: false`; por isso: objeto único, campos ausentes como `null` (não `.optional()`), sem união na raiz. O servidor converte para `TriageResponse` depois.
```ts
export const TriageAiOutput = z.object({
  tipo: z.enum(["pergunta", "resultado"]),
  pergunta: z.string().max(160).nullable(),
  opcoes: z.array(z.string().max(40)).nullable(),           // 2..4 quando houver
  urgencia: z.enum(["nao_urgente", "urgente", "emergencia"]).nullable(),
  servico: z.enum(["usf", "upa", "hospital", "pediatria", "maternidade", "samu"]).nullable(),
  justificativa: z.string().max(280).nullable(),
  cuidado: z.enum(["resfriado", "febre", "corte", "torcao", "dor_abdominal", "dor_cabeca", "vomito_diarreia"]).nullable(),
});
// Na implementação os `.max()` saíram do schema (limites aplicados no servidor) para não arriscar rejeição no strict mode.
// Pós-validação no servidor:
// tipo "pergunta" sem pergunta → tratar como falha → urgente/UPA
// tipo "resultado" sem urgencia/servico → falha → urgente/UPA
```
Chamada (confirmar a API exata com Context7 após instalar): `generateObject({ model: groq(process.env.GROQ_MODEL ?? "openai/gpt-oss-120b"), schema: TriageAiOutput, providerOptions: { groq: { structuredOutputs: true, strictJsonSchema: true } }, ... })`.

import type { CuidadoId } from "@/lib/triage/schema";

// Textos fixos, escolhidos pelo código. A IA nunca escreve orientação de cuidado.
// Sem remédios, sem doses. Não revisado por profissional de saúde (MVP).
export const CUIDADOS_TEXTO: Record<CuidadoId, string[]> = {
  resfriado: ["Descanse e beba bastante água.", "Se aparecer febre alta ou falta de ar, procure uma UPA."],
  febre: [
    "Beba água aos poucos, várias vezes.",
    "Use roupas leves e descanse.",
    "Não tome remédio por conta própria.",
  ],
  corte: [
    "Lave com água corrente e sabão.",
    "Aperte o local com um pano limpo.",
    "Não passe pó de café, pasta de dente ou outros produtos.",
  ],
  torcao: [
    "Não force nem apoie o peso no local.",
    "Coloque gelo enrolado em um pano por até 20 minutos.",
    "Mantenha a parte machucada elevada.",
  ],
  dor_abdominal: [
    "Evite comer até ser avaliado; beba água em pequenos goles.",
    "Não tome remédio para dor por conta própria.",
  ],
  dor_cabeca: ["Descanse em lugar calmo e com pouca luz.", "Beba água."],
  vomito_diarreia: ["Beba água ou soro caseiro em pequenos goles.", "Evite alimentos gordurosos."],
};

const ALARME_PADRAO = ["Não dirija. Peça ajuda a alguém próximo.", "Fique em um lugar seguro e mantenha o telefone por perto."];

const ALARME_POR_SINAL: Record<string, string[]> = {
  "Dor no peito": ["Pare o que está fazendo e fique sentado.", "Não dirija. Peça ajuda a alguém próximo."],
  "Sinais de AVC": ["Anote a hora em que os sintomas começaram.", "Não dê comida, bebida ou remédio."],
  "Convulsão": [
    "Deite a pessoa de lado e afaste objetos em volta.",
    "Não coloque nada na boca e não segure a pessoa.",
  ],
  "Desmaio ou inconsciência": ["Deite a pessoa de lado.", "Não dê comida nem bebida."],
  "Sangramento grave": ["Aperte o local com um pano limpo, sem soltar.", "Mantenha a pessoa deitada."],
  "Queimadura grave": ["Molhe o local com água corrente fria.", "Não passe pomada, manteiga ou pasta de dente."],
  "Intoxicação ou envenenamento": ["Não provoque vômito.", "Guarde a embalagem do produto para mostrar no atendimento."],
  "Picada de animal peçonhento": ["Mantenha a pessoa parada e calma.", "Não corte, não chupe e não amarre o local."],
  "Risco à própria vida": ["Fique perto de alguém de confiança.", "Ligue 188 (CVV): 24 horas, gratuito."],
};

export function cuidadosDoResultado(id: CuidadoId | null | undefined): string[] | undefined {
  return id ? CUIDADOS_TEXTO[id] : undefined;
}

export function cuidadosDoAlarme(sinal: string): string[] {
  return ALARME_POR_SINAL[sinal] ?? ALARME_PADRAO;
}

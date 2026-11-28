import { normalizar } from "@/lib/triage/text";

export interface RedFlag {
  sinal: string;
  motivo: string;
  cvv?: boolean;
}

interface Regra extends RedFlag {
  padroes: RegExp[];
}

// Sem tratamento de negação, de propósito: na dúvida, escalar.
// Lista inicial (docs/red-flags.md). Não é protocolo clínico validado.
const REGRAS: Regra[] = [
  {
    sinal: "Dor no peito",
    motivo: "Dor ou aperto no peito pode ser sinal de problema grave no coração.",
    padroes: [
      /(dor|aperto|pressao|queimacao|pontada|peso)\b.{0,25}\b(peito|torax)/,
      /peito (apertado|apertando|doendo|queimando)/,
      /\binfarto|\benfarte|\binfarte/,
      /dor.{0,30}(desce|vai|irradia|espalha).{0,20}(braco|queixo|mandibula)/,
    ],
  },
  {
    sinal: "Falta de ar grave",
    motivo: "Dificuldade forte para respirar precisa de atendimento imediato.",
    padroes: [
      /nao (consigo|consegue|ta conseguindo|esta conseguindo|to conseguindo) respirar/,
      /falta de ar (muito )?(forte|grave|intensa|grande)/,
      /muita falta de ar/,
      /(ficando|fiquei|ficou|to|ta|estou|esta) sem ar\b/,
      /puxando o ar/,
      /(labio|labios|boca|unha|unhas) (ta |esta |ficou |ficando )?(roxa|roxo|roxas|roxos|azulada|azulado)/,
      /sufocando|sufocado|sufocada/,
    ],
  },
  {
    sinal: "Sinais de AVC",
    motivo: "Boca torta, fala enrolada ou fraqueza de um lado podem ser sinais de AVC. Cada minuto conta.",
    padroes: [
      /boca (ta |esta |ficou )?(torta|caida|entortou|entortando)/,
      /(rosto|cara|face) (ta |esta |ficou )?(torto|torta|caido|caida|paralisad[oa])/,
      /fala (ta |esta |ficou )?(enrolada|embolada|arrastada|enrolando|estranha)/,
      /(nao consegue|nao consigo|parou de) falar/,
      /(braco|perna|lado).{0,25}(fraco|fraca|dormente|sem forca|paralisad[oa]|formigando).{0,25}(um lado|so de um|de repente)/,
      /(um lado|lado (direito|esquerdo)) do corpo.{0,30}(fraco|dormente|paralisad|sem forca|formigando|nao mexe)/,
      /\bderrame\b|\bavc\b/,
      /(perdeu|perdi) a visao/,
    ],
  },
  {
    sinal: "Desmaio ou inconsciência",
    motivo: "Perda de consciência precisa de avaliação de emergência.",
    padroes: [
      /desmai(ou|ei|ando|ada|ado)\b/,
      /\bapagou\b|\bapaguei\b/,
      /nao (acorda|responde|reage)\b/,
      /caiu e nao (levanta|levantou|se mexe)/,
      /inconsciente|desacordad[oa]/,
    ],
  },
  {
    sinal: "Convulsão",
    motivo: "Convulsão precisa de atendimento de emergência.",
    padroes: [
      /convuls/,
      /se debatendo|se debate\b/,
      /olho(s)? (revirad|virad)/,
      /revirando (o|os) olho/,
      /tremendo.{0,20}baba/,
      /ataque epilet/,
    ],
  },
  {
    sinal: "Sangramento grave",
    motivo: "Sangramento que não para ou em grande quantidade é uma emergência.",
    padroes: [
      /sangrando (muito|demais|bastante|sem parar)/,
      /muito sangue/,
      /(sangue|sangramento) (que )?nao (para|parou|estanca)/,
      /nao para de sangrar/,
      /(vomit|toss|cusp)\w* (com )?sangue/,
      /fezes (pretas|escuras|com sangue).{0,40}(tontura|tonto|tonta|fraqueza)/,
      /hemorragia/,
    ],
  },
  {
    sinal: "Trauma grave",
    motivo: "Acidentes e ferimentos graves precisam de atendimento de emergência.",
    padroes: [
      /acidente de (moto|carro|transito|onibus|caminhao)/,
      /atropelad/,
      /caiu (de|do|da) (altura|telhado|laje|escada|andaime|arvore|muro)/,
      /bateu a cabeca.{0,40}(vomit|desmai|confus|sonolent)/,
      /\btiro\b|baleado|baleada|\bfacada|esfaquead/,
      /osso (pra|para) fora|osso (aparecendo|exposto|a mostra)|fratura exposta/,
    ],
  },
  {
    sinal: "Queimadura grave",
    motivo: "Queimaduras grandes, no rosto ou por fogo e eletricidade são emergência.",
    padroes: [
      /queimadura (grande|grave|extensa)/,
      /queim\w+ (o|a|no|na) (rosto|cara|face)/,
      /queim\w+.{0,25}(com fogo|alcool|choque|explos)/,
      /choque eletrico/,
    ],
  },
  {
    sinal: "Reação alérgica grave",
    motivo: "Inchaço na boca, língua ou garganta pode fechar a respiração.",
    padroes: [
      /inch\w+.{0,20}(boca|lingua|garganta|labio|rosto)/,
      /(boca|lingua|garganta|labio|rosto)\w*.{0,15}inch(ou|ando|ad[oa])/,
      /garganta (ta |esta )?fechando/,
      /empol\w+.{0,40}falta de ar/,
    ],
  },
  {
    sinal: "Intoxicação ou envenenamento",
    motivo: "Ingestão de veneno, produto de limpeza ou muitos remédios é emergência.",
    padroes: [
      /tomou (muito|muitos|varios|um monte de|uma cartela|a cartela|todos os) (remedio|comprimido)/,
      /tomei (muito|muitos|varios|um monte de|uma cartela|a cartela|todos os) (remedio|comprimido)/,
      /overdose/,
      /envenen/,
      /(bebeu|tomou|engoliu|tomei|bebi).{0,20}(veneno|agua sanitaria|chumbinho|soda caustica|detergente|querosene|gasolina)/,
    ],
  },
  {
    sinal: "Picada de animal peçonhento",
    motivo: "Picada de cobra ou escorpião precisa de atendimento imediato.",
    padroes: [/(picad|mordid|picou|mordeu)\w*.{0,25}(cobra|escorpiao|aranha)/, /(cobra|escorpiao).{0,20}(picou|mordeu|picada)/],
  },
  {
    sinal: "Risco à própria vida",
    motivo: "Você não está sozinho. Ligue 192 ou fale com o CVV no 188 (24h, gratuito).",
    cvv: true,
    padroes: [
      /(quero|vou|queria|penso em|pensando em|vontade de) (me matar|morrer|tirar (a )?minha vida|acabar com (tudo|a minha vida))/,
      /suicid/,
      /(tentou|tentei) se matar|tentei me matar/,
      /nao (quero|aguento) mais viver/,
      /me cortar|me machucar de proposito/,
    ],
  },
  {
    sinal: "Gestante com sinal de alerta",
    motivo: "Na gravidez, sangramento, perda de líquido ou o bebê parar de mexer exigem avaliação imediata.",
    padroes: [
      /(gravida|gestante|gravidez).{0,60}(sangr|perd\w+ liquido|convuls|visao embacada)/,
      /(sangr|perd\w+ liquido).{0,60}(gravida|gestante|gravidez)/,
      /(estourou|rompeu) a bolsa|bolsa (estourou|rompeu)/,
      /bebe (parou|nao esta|nao ta) (de )?(mexer|mexendo)/,
    ],
  },
  {
    sinal: "Bebê ou criança em risco",
    motivo: "Bebê ou criança mole, roxa ou que não respira bem precisa de socorro imediato.",
    padroes: [
      /(bebe|crianca|filh[oa]|menin[oa]|nenem).{0,40}(mol(e|inh[oa])\b|rox(o|a|inh[oa])|parou de respirar|nao respira)/,
      /engasg\w+.{0,40}(nao (consegue|consigo) respirar|rox[oa]|sem ar)/,
      /(recem.?nascido|bebe de (\d|um|dois) (mes|meses)|bebe de \d+ dias).{0,40}febre/,
      /febre.{0,40}(recem.?nascido|bebe de (\d|um|dois) (mes|meses))/,
    ],
  },
  {
    sinal: "Dor de cabeça súbita e muito forte",
    motivo: "Dor de cabeça que começa de repente e muito forte precisa de avaliação de emergência.",
    padroes: [
      /pior dor de cabeca|pior (dor )?da (minha )?vida/,
      /dor de cabeca.{0,40}(de repente|do nada|subita|explosiva)/,
      /(de repente|do nada).{0,40}dor de cabeca (muito |bem )?(forte|horrivel|insuportavel)/,
      /nuca (dura|rigida|travada)/,
    ],
  },
  {
    sinal: "Febre com manchas na pele",
    motivo: "Febre com manchas roxas ou vermelhas que não somem pode ser infecção grave.",
    padroes: [/febre.{0,50}manchas? (roxa|vermelha|escura)/, /manchas? (roxa|vermelha|escura).{0,50}febre/],
  },
  {
    sinal: "Confusão mental súbita",
    motivo: "Confusão que começa de repente precisa de avaliação de emergência.",
    padroes: [
      /(confus[oa]|desorientad[oa]) (de repente|do nada)/,
      /(ficou|ta|esta) (muito )?(confus[oa]|desorientad[oa])/,
      /nao (fala|diz|esta falando|ta falando) coisa com coisa/,
      /nao reconhece (ninguem|a familia|as pessoas)/,
    ],
  },
];

export function checkRedFlags(texto: string): RedFlag | null {
  const t = normalizar(texto);
  for (const regra of REGRAS) {
    if (regra.padroes.some((p) => p.test(t))) {
      return { sinal: regra.sinal, motivo: regra.motivo, ...(regra.cvv ? { cvv: true } : {}) };
    }
  }
  return null;
}

// Sinais que pedem atendimento no mesmo dia. Se aparecem no relato, a IA não pode responder "não urgente".
const SINAIS_URGENTES: RegExp[] = [
  /\bcorte\w* .{0,40}\b(fundo|profund|grande|abert)|\b(fundo|profund)\w* .{0,20}\bcorte|\bprecis\w+ (de )?ponto/,
  /\b(barriga|abdom\w+)\b.{0,60}\b(lado|embaixo|em baixo|piorando|piorou|forte)|\bdor\w* forte\w* .{0,20}\b(barriga|abdom)/,
  /\bfebre\b.{0,30}\b(39|40|41|alta)\b|\bfebre\b.{0,30}\b(3|4|5|6|7|tres|quatro|cinco|varios) dias/,
  /\bnao (consigo|consegue|da pra|da para) (pisar|andar|levantar|mexer|mover)|\bnao (pisa|levanta|anda)\b/,
  /\b(quebr(ei|ou|ado|ada)|fratur\w+|osso)\b/,
  /\bvomit\w+ .{0,30}\b(sem parar|toda hora|varias vezes|muito)|\bnao para de vomitar/,
];

export function temSinalUrgente(texto: string): boolean {
  const t = normalizar(texto);
  return SINAIS_URGENTES.some((re) => re.test(t));
}

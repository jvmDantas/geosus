import { describe, expect, it } from "vitest";
import { checkRedFlags } from "@/lib/redflags";
import { removerDadosPessoais } from "@/lib/triage/text";

describe("sinais de alarme", () => {
  const alarmes: [string, string][] = [
    ["Tô com uma dor forte no peito que desce pro braço esquerdo e tô suando frio", "Dor no peito"],
    ["Minha mãe tá com a boca torta e a fala enrolada desde agora há pouco", "Sinais de AVC"],
    ["Meu filho de 2 anos tá se debatendo com o olho revirado", "Convulsão"],
    ["não é dor no peito, é nas costas", "Dor no peito"],
    ["dor de cabeça que começou de repente, a pior da vida", "Dor de cabeça súbita e muito forte"],
    ["não consigo respirar direito", "Falta de ar grave"],
    ["meu pai desmaiou na cozinha", "Desmaio ou inconsciência"],
    ["cortei o braço e não para de sangrar", "Sangramento grave"],
    ["sofri um acidente de moto", "Trauma grave"],
    ["minha língua inchou depois de comer camarão", "Reação alérgica grave"],
    ["minha filha bebeu água sanitária", "Intoxicação ou envenenamento"],
    ["fui picado por um escorpião", "Picada de animal peçonhento"],
    ["estou grávida e com sangramento", "Gestante com sinal de alerta"],
    ["meu bebê está molinho e não mama", "Bebê ou criança em risco"],
    ["febre alta com manchas roxas na perna", "Febre com manchas na pele"],
    ["meu avô não fala coisa com coisa", "Confusão mental súbita"],
  ];
  it.each(alarmes)("%s → %s", (texto, sinal) => {
    expect(checkRedFlags(texto)?.sinal).toBe(sinal);
  });

  it("saúde mental indica também o CVV", () => {
    const flag = checkRedFlags("não aguento mais, quero me matar");
    expect(flag?.sinal).toBe("Risco à própria vida");
    expect(flag?.cvv).toBe(true);
  });

  const semAlarme = [
    "Tô com nariz escorrendo e garganta arranhando faz dois dias, sem febre",
    "Preciso renovar a receita do remédio de pressão, acabou ontem",
    "Cortei a mão com faca na cozinha, o corte é fundo mas parou de sangrar",
    "Febre de 39 há 3 dias, dor no corpo e atrás dos olhos",
    "Torci o tornozelo jogando bola, inchou e não consigo pisar",
    "Dor de barriga desde ontem, agora mais do lado direito embaixo",
    "Tô com dor de cabeça faz 3 dias, não passa com dipirona",
    "não",
    "sim, 2 vezes",
  ];
  it.each(semAlarme)("sem alarme: %s", (texto) => {
    expect(checkRedFlags(texto)).toBeNull();
  });
});

describe("dados pessoais", () => {
  it("remove CPF, telefone e e-mail", () => {
    const limpo = removerDadosPessoais(
      "Meu CPF é 123.456.789-00, telefone (83) 98888-7777, email joao@exemplo.com, febre há 2 dias",
    );
    expect(limpo).not.toMatch(/123\.456|98888|joao@/);
    expect(limpo).toContain("febre há 2 dias");
  });
});

describe("dados pessoais com outros separadores", () => {
  it.each(["meu telefone é (83) 98888.7777", "CPF 123 456 789 00", "cpf 123.456.789.00"])("remove: %s", (t) => {
    expect(removerDadosPessoais(t)).not.toMatch(/\d{4}/);
    expect(removerDadosPessoais(t)).toContain("[removido]");
  });
  it("mantém números de sintomas", () => {
    expect(removerDadosPessoais("febre de 39 há 3 dias, pressão 13 por 8")).toBe("febre de 39 há 3 dias, pressão 13 por 8");
  });
});

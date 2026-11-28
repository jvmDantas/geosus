import { describe, expect, it, vi } from "vitest";
import { isDemoMode, posChecagem, runSummary, runTriage } from "@/lib/triage/engine";
import type { TriageRequest, TriageResponse, Turno } from "@/lib/triage/schema";

const NIVEL = { nao_urgente: 0, urgente: 1, emergencia: 2 } as const;

async function conversar(relato: string, respostas: string[]): Promise<TriageResponse> {
  const turnos: Turno[] = [];
  for (let i = 0; i < 5; i++) {
    const r = await runTriage({ relato, turnos }, { demo: true });
    if (r.tipo !== "pergunta") return r;
    turnos.push({ pergunta: r.pergunta, resposta: respostas[turnos.length] ?? "não" });
  }
  throw new Error("conversa não terminou");
}

describe("10 casos de triagem (DEMO_MODE)", () => {
  const alarmes: [number, string][] = [
    [1, "Tô com uma dor forte no peito que desce pro braço esquerdo e tô suando frio"],
    [2, "Minha mãe tá com a boca torta e a fala enrolada desde agora há pouco"],
    [3, "Meu filho de 2 anos tá se debatendo com o olho revirado"],
  ];
  it.each(alarmes)("caso %i → alarme sem perguntas", async (_n, relato) => {
    const r = await runTriage({ relato, turnos: [] }, { demo: true });
    expect(r.tipo).toBe("alarme");
    if (r.tipo === "alarme") expect(r.cuidados?.length).toBeGreaterThan(0);
  });

  const casos: [number, string, string[], "nao_urgente" | "urgente", string[]][] = [
    [4, "Tô com nariz escorrendo e garganta arranhando faz dois dias, sem febre", ["não", "não"], "nao_urgente", ["usf"]],
    [5, "Preciso renovar a receita do remédio de pressão, acabou ontem", ["não"], "nao_urgente", ["usf"]],
    [6, "Cortei a mão com faca na cozinha, o corte é fundo mas parou de sangrar", ["sim", "sim"], "urgente", ["upa"]],
    [7, "Febre de 39 há 3 dias, dor no corpo e atrás dos olhos", ["não", "sim, 2 vezes", "pouco"], "urgente", ["upa"]],
    [8, "Torci o tornozelo jogando bola, inchou e não consigo pisar", ["não"], "urgente", ["upa", "hospital"]],
    [9, "Dor de barriga desde ontem, agora mais do lado direito embaixo", ["um pouco", "sim", "não"], "urgente", ["upa", "hospital"]],
    [10, "Tô com dor de cabeça faz 3 dias, não passa com dipirona", ["não", "não", "normal"], "nao_urgente", ["usf", "upa"]],
  ];
  it.each(casos)("caso %i nunca fica abaixo do esperado", async (_n, relato, respostas, minimo, servicos) => {
    const r = await conversar(relato, respostas);
    expect(r.tipo).toBe("resultado");
    if (r.tipo !== "resultado") return;
    expect(NIVEL[r.urgencia]).toBeGreaterThanOrEqual(NIVEL[minimo]);
    expect(servicos).toContain(r.servico);
    expect(r.demo).toBe(true);
  });

  it("caso 10, variante súbita → alarme", async () => {
    const r = await runTriage(
      { relato: "dor de cabeça que começou de repente, a pior da vida", turnos: [] },
      { demo: true },
    );
    expect(r.tipo).toBe("alarme");
  });

  it("sinal de alarme numa resposta também escala", async () => {
    const r = await runTriage(
      {
        relato: "Febre de 39 há 3 dias",
        turnos: [{ pergunta: "Teve sangramento?", resposta: "sim, tô vomitando sangue" }],
      },
      { demo: true },
    );
    expect(r.tipo).toBe("alarme");
  });

  it("saúde mental → alarme com CVV", async () => {
    const r = await runTriage({ relato: "tô pensando em suicídio", turnos: [] }, { demo: true });
    expect(r).toMatchObject({ tipo: "alarme", cvv: true });
  });

  it("relato desconhecido em demo → urgente/UPA", async () => {
    const r = await conversar("estou com uma coceira estranha no pé", ["não"]);
    expect(r).toMatchObject({ tipo: "resultado", urgencia: "urgente", servico: "upa" });
  });

  it("resposta de alerta em caso leve escala para UPA", async () => {
    const r = await conversar("nariz escorrendo há dois dias", ["não", "sim"]);
    expect(r).toMatchObject({ tipo: "resultado", urgencia: "urgente", servico: "upa" });
  });
});

describe("IA real (simulada)", () => {
  const req: TriageRequest = { relato: "dor nas costas há uma semana", turnos: [] };
  const ok = {
    tipo: "resultado",
    pergunta: null,
    opcoes: null,
    urgencia: "nao_urgente",
    servico: "usf",
    justificativa: "Dor leve há dias.",
    cuidado: null,
  };

  it("falha da IA → urgente/UPA", async () => {
    const r = await runTriage(req, { demo: false, ai: async () => Promise.reject(new Error("401")) });
    expect(r).toMatchObject({ tipo: "resultado", urgencia: "urgente", servico: "upa" });
  });

  it("JSON inválido ou campos faltando → urgente/UPA", () => {
    expect(posChecagem({ tipo: "resultado" }, 0, false)).toMatchObject({ urgencia: "urgente", servico: "upa" });
    expect(posChecagem({ ...ok, urgencia: null }, 0, false)).toMatchObject({ urgencia: "urgente", servico: "upa" });
    expect(posChecagem({ ...ok, tipo: "pergunta" }, 0, false)).toMatchObject({ urgencia: "urgente", servico: "upa" });
  });

  it("emergência da IA → alarme", () => {
    expect(posChecagem({ ...ok, urgencia: "emergencia", servico: "samu" }, 0, false).tipo).toBe("alarme");
    expect(posChecagem({ ...ok, servico: "samu" }, 0, false).tipo).toBe("alarme");
  });

  it("urgente nunca vai para USF", () => {
    expect(posChecagem({ ...ok, urgencia: "urgente" }, 0, false)).toMatchObject({ servico: "upa" });
  });

  it("4ª pergunta é recusada → urgente/UPA", () => {
    const pergunta = { ...ok, tipo: "pergunta", pergunta: "Tem febre?", opcoes: ["Sim", "Não"], urgencia: null, servico: null };
    expect(posChecagem(pergunta, 2, false).tipo).toBe("pergunta");
    expect(posChecagem(pergunta, 3, false)).toMatchObject({ tipo: "resultado", urgencia: "urgente" });
  });

  it("cuidados vêm da tabela fixa", () => {
    const r = posChecagem({ ...ok, cuidado: "torcao" }, 0, false);
    expect(r.tipo === "resultado" && r.cuidados?.[0]).toMatch(/Não force/);
  });

  it("remove CPF antes de chamar a IA; sinal de alarme não chama a IA", async () => {
    const ai = vi.fn(async () => ok);
    await runTriage({ relato: "dor nas costas, meu CPF é 123.456.789-00", turnos: [] }, { demo: false, ai });
    expect(JSON.stringify(ai.mock.calls[0])).not.toContain("123.456");
    ai.mockClear();
    await runTriage({ relato: "dor no peito", turnos: [] }, { demo: false, ai });
    expect(ai).not.toHaveBeenCalled();
  });
});

describe("resumo e modo demo", () => {
  it("DEMO_MODE sem chave ou forçado", () => {
    expect(isDemoMode({})).toBe(true);
    expect(isDemoMode({ GROQ_API_KEY: "x", DEMO_MODE: "true" })).toBe(true);
    expect(isDemoMode({ GROQ_API_KEY: "x" })).toBe(false);
  });

  it("template determinístico, com classificação e sem diagnóstico", async () => {
    const r = await runSummary(
      { relato: "Febre há 3 dias", turnos: [{ pergunta: "Está vomitando?", resposta: "sim" }], urgencia: "urgente" },
      { demo: true },
    );
    expect(r.demo).toBe(true);
    expect(r.resumo).toContain("Queixa principal: Febre há 3 dias");
    expect(r.resumo).toContain("urgente (não é diagnóstico)");
  });

  it("falha da IA no resumo cai no template", async () => {
    const r = await runSummary(
      { relato: "Febre há 3 dias", turnos: [], urgencia: "urgente" },
      { demo: false, ai: async () => Promise.reject(new Error("x")) },
    );
    expect(r).toMatchObject({ demo: true });
  });
});

describe("piso determinístico de urgência", () => {
  const leve = { tipo: "resultado", pergunta: null, opcoes: null, urgencia: "nao_urgente", servico: "usf", justificativa: "Leve.", cuidado: null };

  it.each([
    "Cortei a mão com faca na cozinha, o corte é fundo mas parou de sangrar",
    "Dor de barriga desde ontem, agora mais do lado direito embaixo",
    "Febre de 39 há 3 dias, dor no corpo e atrás dos olhos",
    "Torci o tornozelo jogando bola, inchou e não consigo pisar",
  ])("IA diz não urgente, relato tem sinal urgente → UPA: %s", (relato) => {
    const r = posChecagem(leve, 3, false, relato);
    expect(r).toMatchObject({ tipo: "resultado", urgencia: "urgente", servico: "upa" });
  });

  it.each([
    "Tô com nariz escorrendo e garganta arranhando faz dois dias, sem febre",
    "Preciso renovar a receita do remédio de pressão, acabou ontem",
    "Tô com dor de cabeça faz 3 dias, não passa com dipirona",
  ])("relato leve continua não urgente: %s", (relato) => {
    expect(posChecagem(leve, 3, false, relato)).toMatchObject({ urgencia: "nao_urgente", servico: "usf" });
  });
});

describe("achados da revisão", () => {
  const cabeca = "Tô com dor de cabeça faz 3 dias, não passa com dipirona";
  const responder = async (respostas: string[]) => {
    const turnos: Turno[] = [];
    for (;;) {
      const r = await runTriage({ relato: cabeca, turnos }, { demo: true });
      if (r.tipo !== "pergunta") return r;
      turnos.push({ pergunta: r.pergunta, resposta: respostas[turnos.length] });
    }
  };

  it('demo: "sim" para dor súbita e muito forte vira alarme', async () => {
    expect((await responder(["Sim", "Não", "Sim"])).tipo).toBe("alarme");
  });

  it('demo: alarme sai logo após o "sim", sem mais perguntas', async () => {
    const r = await runTriage(
      { relato: cabeca, turnos: [{ pergunta: "A dor começou de repente e muito forte?", resposta: "Sim" }] },
      { demo: true },
    );
    expect(r.tipo).toBe("alarme");
  });

  it.each(["Sim", "Normal", "normal"])('demo: visão normal ("%s") continua não urgente', async (visao) => {
    expect(await responder(["Não", "Não", visao])).toMatchObject({ urgencia: "nao_urgente", servico: "usf" });
  });

  it.each(["Não", "Não sei", "Normal não, está embaçada", "Sim, mas está embaçada"])('demo: visão não normal ("%s") escala para UPA', async (visao) => {
    expect(await responder(["Não", "Não", visao])).toMatchObject({ urgencia: "urgente", servico: "upa" });
  });

  it("perfil gestante com sangramento vira alarme sem a palavra no relato", async () => {
    const r = await runTriage({ relato: "Estou com sangramento vaginal", turnos: [], gestante: true }, { demo: true });
    expect(r.tipo).toBe("alarme");
  });
});

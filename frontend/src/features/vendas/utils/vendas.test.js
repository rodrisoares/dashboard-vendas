import { describe, it, expect } from "vitest";
import {
  SEM_ANO,
  calcularResumo,
  formatarDataHora,
  formatarDataRelativa,
  formatarEntradaMoeda,
  formatarReal,
  formatarRealCompacto,
  mesesDoResumo,
  normalizarAno,
  parseMoeda,
  rotuloAno,
} from "./vendas";

describe("normalizarAno / rotuloAno", () => {
  it("mantém anos numéricos e rotula normalmente", () => {
    expect(normalizarAno(2024)).toBe(2024);
    expect(rotuloAno(2024)).toBe("2024");
  });

  it("mapeia ano ausente (null/undefined) para o sentinela SEM_ANO", () => {
    expect(normalizarAno(null)).toBe(SEM_ANO);
    expect(normalizarAno(undefined)).toBe(SEM_ANO);
    expect(rotuloAno(SEM_ANO)).toBe("Sem ano");
    expect(rotuloAno(null)).toBe("Sem ano");
  });
});

describe("mesesDoResumo", () => {
  it("filtra pelo ano e formata com nome do mês, ordenado", () => {
    const resumo = [
      { ano: 2023, mes: 3, total: 30 },
      { ano: 2023, mes: 1, total: 10 },
      { ano: 2022, mes: 1, total: 99 },
    ];
    expect(mesesDoResumo(resumo, 2023)).toEqual([
      { mes: 1, nome: "Jan", total: 10 },
      { mes: 3, nome: "Mar", total: 30 },
    ]);
  });

  it("recupera registros sem ano ao filtrar por SEM_ANO", () => {
    const resumo = [
      { ano: null, mes: 5, total: 42 },
      { ano: 2023, mes: 5, total: 10 },
    ];
    expect(mesesDoResumo(resumo, SEM_ANO)).toEqual([
      { mes: 5, nome: "Mai", total: 42 },
    ]);
  });
});

describe("calcularResumo", () => {
  it("retorna zeros para lista vazia", () => {
    expect(calcularResumo([])).toMatchObject({
      total: 0,
      media: 0,
      melhorMes: null,
      qtdMeses: 0,
      variacao: null,
      tendencia: "estavel",
    });
  });

  it("calcula total, média, melhor/pior mês e variação", () => {
    const meses = [
      { mes: 1, nome: "Jan", total: 100 },
      { mes: 2, nome: "Fev", total: 200 },
    ];
    const r = calcularResumo(meses);
    expect(r.total).toBe(300);
    expect(r.media).toBe(150);
    expect(r.melhorMes.mes).toBe(2);
    expect(r.piorMes.mes).toBe(1);
    expect(r.variacao).toBe(100);
    expect(r.tendencia).toBe("alta");
  });
});

describe("calcularResumo — mês faltando", () => {
  it("não calcula variação entre meses que não são consecutivos", () => {
    const r = calcularResumo([
      { mes: 1, nome: "Jan", total: 100 },
      { mes: 3, nome: "Mar", total: 200 },
    ]);
    expect(r.variacao).toBeNull();
    expect(r.tendencia).toBe("estavel");
  });
});

describe("formatarReal", () => {
  it("formata número como moeda BRL e trata nulos", () => {
    expect(formatarReal(1234.5)).toContain("1.234,5");
    expect(formatarReal(null)).toContain("0,00");
  });
});

describe("formatarRealCompacto", () => {
  it.each([
    [0, "R$ 0"],
    [950, "R$ 950"],
    [12000, "R$ 12 mil"],
    [1500000, "R$ 1,5 mi"],
  ])("abrevia %d", (valor, esperado) => {
    expect(formatarRealCompacto(valor).replace(/\s/g, " ")).toBe(esperado);
  });
});

describe("formatarDataHora", () => {
  it("mostra data e hora curtas, e travessão sem data", () => {
    expect(formatarDataHora(new Date(2026, 11, 28, 14, 32))).toMatch(/28\/12\/26.*14:32/);
    expect(formatarDataHora(undefined)).toBe("—");
    expect(formatarDataHora("x")).toBe("—");
  });
});

describe("formatarDataRelativa", () => {
  const agora = new Date(2026, 11, 29, 9, 0);
  it.each([
    [new Date(2026, 11, 29, 8, 5), "hoje, 08:05"],
    [new Date(2026, 11, 28, 23, 50), "ontem, 23:50"], // há menos de 24 horas
    [new Date(2026, 11, 26, 14, 0), "há 3 dias"],
    [new Date(2026, 10, 2, 14, 0), "02/11/2026"],
    [undefined, "—"],
  ])("%s vira %s", (valor, esperado) => {
    expect(formatarDataRelativa(valor, agora)).toBe(esperado);
  });
});

describe("parseMoeda", () => {
  it.each([
    ["45000", 45000],
    ["45000,50", 45000.5],
    ["45.000,50", 45000.5],
    ["1.500", 1500],
    ["45.000.000", 45000000],
    ["R$ 45.000,50", 45000.5],
    ["1500.50", 1500.5],
    ["1.5", 1.5],
    ["0", 0],
    ["-200,50", -200.5],
    ["1,500.50", 1500.5],
    ["$1,234,567.8", 1234567.8],
  ])("interpreta %s como %d", (texto, esperado) => {
    expect(parseMoeda(texto)).toBe(esperado);
  });

  it("devolve null quando não há valor interpretável", () => {
    expect(parseMoeda("")).toBeNull();
    expect(parseMoeda("   ")).toBeNull();
    expect(parseMoeda("abc")).toBeNull();
    expect(parseMoeda(null)).toBeNull();
    expect(parseMoeda(undefined)).toBeNull();
    expect(parseMoeda("-")).toBeNull();
  });

  it("aceita número direto (idempotente)", () => {
    expect(parseMoeda(1500.5)).toBe(1500.5);
    expect(parseMoeda(NaN)).toBeNull();
  });

  it("resolve o ponto ambíguo a favor do formato pt-BR só quando parece milhar", () => {
    // "1.500" tem cara de milhar agrupado; "1.50" e "1.5" não.
    expect(parseMoeda("1.500")).toBe(1500);
    expect(parseMoeda("1.50")).toBe(1.5);
    expect(parseMoeda("1.5")).toBe(1.5);
  });
});

describe("formatarEntradaMoeda", () => {
  it("formata no padrão pt-BR, sem o símbolo da moeda", () => {
    // O rótulo do campo já diz "(R$)"; repetir dentro do input atrapalha a edição.
    expect(formatarEntradaMoeda(45000)).toBe("45.000,00");
    expect(formatarEntradaMoeda(1500.5)).toBe("1.500,50");
    expect(formatarEntradaMoeda(0)).toBe("0,00");
  });

  it("devolve string vazia para ausência de valor", () => {
    expect(formatarEntradaMoeda(null)).toBe("");
    expect(formatarEntradaMoeda(undefined)).toBe("");
    expect(formatarEntradaMoeda(NaN)).toBe("");
  });

  it("faz ida e volta com parseMoeda", () => {
    for (const n of [0, 1500.5, 45000, 999999.99]) {
      expect(parseMoeda(formatarEntradaMoeda(n))).toBe(n);
    }
  });
});

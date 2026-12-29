import { describe, it, expect } from "vitest";
import { montarGrade } from "./grade";

const hoje = new Date(2026, 2, 10); // março de 2026
const mes = (total, quantidade = 1) => ({ total, quantidade });

describe("montarGrade", () => {
  const grade = montarGrade({
    resumoPorAno: new Map([
      [2024, new Map([[11, mes(100)]])],
      [2026, new Map([[1, mes(80, 2)]])],
    ]),
    metasPorAno: new Map([[2026, { anual: 1200, mensais: new Map() }]]),
    hoje,
  });

  it("inclui os anos sem vendas do intervalo, do mais recente ao mais antigo", () => {
    expect(grade.linhas.map((l) => l.ano)).toEqual([2026, 2025, 2024]);
    expect(grade.linhas.map((l) => l.total)).toEqual([80, 0, 100]);
  });

  it("marca como pendente só o que já deveria ter lançamento", () => {
    const pendentes = grade.linhas.map((l) =>
      l.meses.filter((m) => m.pendente).map((m) => m.mes)
    );
    // Março ainda está em andamento; antes de nov/2024 não havia lançamentos.
    expect(pendentes[0]).toEqual([2]);
    expect(pendentes[1]).toHaveLength(12);
    expect(pendentes[2]).toEqual([12]);
    expect(grade.pendentes).toBe(14);
  });

  it("traz a situação frente à meta", () => {
    expect(grade.linhas[0].meses[0]).toMatchObject({
      quantidade: 2,
      meta: 100,
      situacao: "abaixo",
    });
  });

  it("mantém os registros sem ano no fim, sem cobrar meses", () => {
    const { linhas, pendentes } = montarGrade({
      resumoPorAno: new Map([[0, new Map([[1, mes(5)]])]]),
      hoje,
    });
    expect(linhas.map((l) => l.ano)).toEqual([0]);
    expect(pendentes).toBe(0);
  });

  it("devolve vazio sem vendas", () => {
    expect(montarGrade({ resumoPorAno: new Map(), hoje })).toEqual({
      linhas: [],
      pendentes: 0,
    });
  });
});

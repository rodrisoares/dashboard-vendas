import { describe, it, expect } from "vitest";
import { montarAtalhos } from "./atalhos";

const hoje = new Date(2026, 7, 10);
const PERIODOS = [
  { ano: 2025, meses: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
  { ano: 2026, meses: [1, 2, 3, 4, 5] },
];
const montar = (over) =>
  Object.fromEntries(
    montarAtalhos({ periodos: PERIODOS, ano: 2026, mesDe: 1, mesAte: 5, hoje, ...over }).map(
      (a) => [a.id, a]
    )
  );

describe("montarAtalhos", () => {
  it("calcula as faixas dentro do ano em tela", () => {
    const a = montar({ ano: 2025, mesAte: 12 });
    expect([a.ultimos3.de, a.ultimos3.ate]).toEqual([10, 12]);
    expect([a.sem1.de, a.sem1.ate]).toEqual([1, 6]);
    expect([a.sem2.de, a.sem2.ate]).toEqual([7, 12]);
    // "Este ano" é sempre o ano corrente.
    expect(a.ano).toMatchObject({ ano: 2026, de: 1, ate: 5, ativo: false });
  });

  it("marca o atalho em vigor e desabilita o que não tem dados", () => {
    const a = montar();
    expect(a.ano.ativo).toBe(true);
    expect(a.ultimos3.ativo).toBe(false);
    expect(a.sem2.disponivel).toBe(false);
  });
});

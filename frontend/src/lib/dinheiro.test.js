import { describe, it, expect } from "vitest";
import { somarReais } from "./dinheiro";

describe("somarReais", () => {
  it("soma sem erro de ponto flutuante", () => {
    expect(somarReais([0.1, 0.2])).toBe(0.3);
    expect(somarReais([0.1, 0.7, 2.2, 0.2, 1.1])).toBe(4.3);
    expect(somarReais([])).toBe(0);
  });
});

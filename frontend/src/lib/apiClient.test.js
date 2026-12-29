import { describe, it, expect, afterEach, vi } from "vitest";
import { request } from "./apiClient";

afterEach(() => vi.unstubAllGlobals());

const responder = (status, corpo) =>
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: false,
      status,
      json: () => Promise.resolve(corpo),
    })
  );

describe("request — erros", () => {
  it("expõe código e campos, com a mensagem sem o nome técnico", async () => {
    responder(400, {
      error: "valorVendido: Valor inválido.",
      codigo: "VALIDACAO",
      campos: [{ campo: "valorVendido", mensagem: "Valor inválido." }],
    });
    await expect(request("/x")).rejects.toMatchObject({
      message: "Valor inválido.",
      status: 400,
      codigo: "VALIDACAO",
      campos: { valorVendido: "Valor inválido." },
    });
  });

  it("usa a mensagem da API quando não há campos", async () => {
    responder(404, { error: "Venda não encontrada.", codigo: "NAO_ENCONTRADO" });
    await expect(request("/x")).rejects.toMatchObject({
      message: "Venda não encontrada.",
      campos: {},
    });
  });
});

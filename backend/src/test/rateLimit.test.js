import { describe, it, expect, vi } from "vitest";
import request from "supertest";

// Os limitadores são desligados com NODE_ENV=test; aqui simulamos outro ambiente
// para exercitar os tetos reais no app completo.
vi.mock("../config/env.js", () => ({
  env: { NODE_ENV: "development", PORT: 3000, CORS_ORIGIN: [], TRUST_PROXY: false },
}));
vi.mock("../config/logger.js", async () => {
  const { default: pino } = await import("pino");
  return { logger: pino({ level: "silent" }) };
});

const { default: app } = await import("../app.js");

describe("Rate limiting", () => {
  it("não conta o healthcheck na cota de leitura", async () => {
    const primeira = await request(app).get("/api/v1/vendas");
    const saude = await request(app).get("/health");
    const segunda = await request(app).get("/api/v1/vendas");

    expect(saude.headers).not.toHaveProperty("ratelimit-limit");
    expect(primeira.headers["ratelimit-limit"]).toBe("1000");
    expect(Number(segunda.headers["ratelimit-remaining"])).toBe(
      Number(primeira.headers["ratelimit-remaining"]) - 1
    );
  });

  it("permite lançar um histórico de vários anos em sequência", async () => {
    // Seis anos de lançamentos: o teto antigo, de 30, bloqueava no terceiro.
    for (let i = 0; i < 72; i++) {
      const res = await request(app)
        .post("/api/v1/vendas")
        .send({ ano: 2018 + Math.floor(i / 12), mes: (i % 12) + 1, valorVendido: 10 });
      expect(res.status).toBe(201);
    }
  });
});

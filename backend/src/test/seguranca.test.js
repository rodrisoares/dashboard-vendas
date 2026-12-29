import { describe, it, expect, vi } from "vitest";
import express from "express";
import cors from "cors";
import request from "supertest";

// O `env` é validado e congelado na importação, então aqui simulamos um
// ambiente COM as travas ligadas (API_KEY e CORS_ORIGIN definidos) — é o
// cenário de produção, que os demais testes não exercitam.
const CHAVE = "chave-de-teste-com-mais-de-16-caracteres";

vi.mock("../config/env.js", () => ({
  env: {
    NODE_ENV: "test",
    PORT: 3000,
    API_KEY: "chave-de-teste-com-mais-de-16-caracteres",
    CORS_ORIGIN: ["https://app.permitido.com"],
    TRUST_PROXY: false,
  },
}));

const { exigirApiKey } = await import("../middlewares/apiKey.js");
const { corsOptions } = await import("../config/cors.js");
const { errorHandler } = await import("../middlewares/errorHandler.js");

// App mínimo com as mesmas peças de segurança do app real, sem banco.
const criarApp = () => {
  const app = express();
  app.use(cors(corsOptions));
  app.use(express.json());
  app.get("/recurso", (req, res) => res.json({ ok: true }));
  app.post("/recurso", exigirApiKey, (req, res) => res.status(201).json({ ok: true }));
  app.use(errorHandler);
  return app;
};

describe("API key nas rotas de escrita", () => {
  it("recusa escrita sem o cabeçalho x-api-key com 401", async () => {
    const res = await request(criarApp()).post("/recurso").send({});
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/x-api-key/);
  });

  it("recusa escrita com chave errada", async () => {
    const res = await request(criarApp())
      .post("/recurso")
      .set("x-api-key", "chave-errada-mas-do-mesmo-tamanho-aqui")
      .send({});
    expect(res.status).toBe(401);
  });

  it("aceita escrita com a chave correta", async () => {
    const res = await request(criarApp())
      .post("/recurso")
      .set("x-api-key", CHAVE)
      .send({});
    expect(res.status).toBe(201);
  });

  it("não exige chave nas leituras", async () => {
    const res = await request(criarApp()).get("/recurso");
    expect(res.status).toBe(200);
  });
});

describe("CORS", () => {
  it("autoriza uma origem da lista", async () => {
    const res = await request(criarApp())
      .get("/recurso")
      .set("Origin", "https://app.permitido.com");
    expect(res.status).toBe(200);
    expect(res.headers["access-control-allow-origin"]).toBe(
      "https://app.permitido.com"
    );
  });

  it("bloqueia uma origem fora da lista com 403", async () => {
    const res = await request(criarApp())
      .get("/recurso")
      .set("Origin", "https://site-malicioso.com");
    expect(res.status).toBe(403);
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("permite requisições sem Origin (curl, healthcheck)", async () => {
    const res = await request(criarApp()).get("/recurso");
    expect(res.status).toBe(200);
  });
});

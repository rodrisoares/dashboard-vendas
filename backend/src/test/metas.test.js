import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import app from "../app.js";
import Meta from "../models/Meta.js";

const anoAtual = new Date().getFullYear();

// Garante que o índice único { ano, mes } exista antes dos testes que dependem
// dele (o memory-server começa sem índices construídos).
beforeAll(async () => {
  await Meta.syncIndexes();
});

describe("GET /metas", () => {
  it("retorna lista vazia quando não há metas", async () => {
    const res = await request(app).get("/api/v1/metas");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("lista as metas, filtrando por ano", async () => {
    await Meta.create({ ano: 2023, mes: null, valor: 1000 });
    await Meta.create({ ano: 2024, mes: 1, valor: 500 });

    const res = await request(app).get("/api/v1/metas?ano=2024");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ ano: 2024, mes: 1, valor: 500 });
  });
});

describe("POST /metas", () => {
  it("cria uma meta anual (mes omitido → null)", async () => {
    const res = await request(app)
      .post("/api/v1/metas")
      .send({ ano: anoAtual, valor: 120000 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ ano: anoAtual, mes: null, valor: 120000 });
    expect(res.body._id).toBeDefined();
  });

  it("cria uma meta mensal", async () => {
    const res = await request(app)
      .post("/api/v1/metas")
      .send({ ano: anoAtual, mes: 5, valor: 10000 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ ano: anoAtual, mes: 5, valor: 10000 });
  });

  it("rejeita meta duplicada para o mesmo período com 409", async () => {
    await request(app).post("/api/v1/metas").send({ ano: anoAtual, mes: 3, valor: 100 });
    const res = await request(app)
      .post("/api/v1/metas")
      .send({ ano: anoAtual, mes: 3, valor: 200 });

    expect(res.status).toBe(409);
    expect(res.body.error).toBeDefined();
  });

  it("rejeita valor negativo com 400", async () => {
    const res = await request(app)
      .post("/api/v1/metas")
      .send({ ano: anoAtual, valor: -1 });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it("rejeita mês fora do intervalo com 400", async () => {
    const res = await request(app)
      .post("/api/v1/metas")
      .send({ ano: anoAtual, mes: 13, valor: 100 });

    expect(res.status).toBe(400);
  });
});

describe("PUT /metas/:id", () => {
  it("atualiza o valor de uma meta existente", async () => {
    const meta = await Meta.create({ ano: anoAtual, mes: 6, valor: 100 });

    const res = await request(app)
      .put(`/api/v1/metas/${meta._id}`)
      .send({ valor: 999 });

    expect(res.status).toBe(200);
    expect(res.body.valor).toBe(999);
  });

  it("retorna 404 para id inexistente", async () => {
    const res = await request(app)
      .put("/api/v1/metas/64b7f0f0f0f0f0f0f0f0f0f0")
      .send({ valor: 10 });
    expect(res.status).toBe(404);
  });

  it("retorna 400 para id malformado", async () => {
    const res = await request(app).put("/api/v1/metas/123").send({ valor: 10 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("ID inválido.");
  });
});

describe("DELETE /metas/:id", () => {
  it("remove uma meta existente", async () => {
    const meta = await Meta.create({ ano: anoAtual, mes: 7, valor: 100 });

    const res = await request(app).delete(`/api/v1/metas/${meta._id}`);
    expect(res.status).toBe(200);

    const conferindo = await Meta.findById(meta._id);
    expect(conferindo).toBeNull();
  });

  it("retorna 404 ao remover id inexistente", async () => {
    const res = await request(app).delete("/api/v1/metas/64b7f0f0f0f0f0f0f0f0f0f0");
    expect(res.status).toBe(404);
  });
});

describe("PUT /metas/lote", () => {
  it("cria, atualiza e remove metas mensais numa única requisição", async () => {
    await Meta.create({ ano: anoAtual, mes: 1, valor: 100 }); // será atualizada
    await Meta.create({ ano: anoAtual, mes: 2, valor: 200 }); // será removida

    const res = await request(app)
      .put("/api/v1/metas/lote")
      .send({
        ano: anoAtual,
        metas: [
          { mes: 1, valor: 150 },
          { mes: 2, valor: null },
          { mes: 3, valor: 300 },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      ano: anoAtual,
      criadas: 1,
      atualizadas: 1,
      removidas: 1,
    });

    const metas = await Meta.find({ ano: anoAtual }).sort({ mes: 1 });
    expect(metas).toHaveLength(2);
    expect(metas[0]).toMatchObject({ mes: 1, valor: 150 });
    expect(metas[1]).toMatchObject({ mes: 3, valor: 300 });
  });

  it("trata valor 0 como remoção da meta do mês", async () => {
    await Meta.create({ ano: anoAtual, mes: 5, valor: 900 });

    const res = await request(app)
      .put("/api/v1/metas/lote")
      .send({ ano: anoAtual, metas: [{ mes: 5, valor: 0 }] });

    expect(res.status).toBe(200);
    expect(res.body.removidas).toBe(1);
    expect(await Meta.findOne({ ano: anoAtual, mes: 5 })).toBeNull();
  });

  it("não afeta a meta anual (mes null) do mesmo ano", async () => {
    const anual = await Meta.create({ ano: anoAtual, mes: null, valor: 50000 });

    await request(app)
      .put("/api/v1/metas/lote")
      .send({ ano: anoAtual, metas: [{ mes: 4, valor: 4000 }] });

    const conferindo = await Meta.findById(anual._id);
    expect(conferindo.valor).toBe(50000);
  });

  it("rejeita mês repetido no lote com 400", async () => {
    const res = await request(app)
      .put("/api/v1/metas/lote")
      .send({
        ano: anoAtual,
        metas: [
          { mes: 3, valor: 100 },
          { mes: 3, valor: 200 },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/repetido/i);
  });

  it("rejeita lote vazio com 400", async () => {
    const res = await request(app)
      .put("/api/v1/metas/lote")
      .send({ ano: anoAtual, metas: [] });

    expect(res.status).toBe(400);
  });
});

describe("Mensagens de validação", () => {
  // O Zod 4 removeu `invalid_type_error`: a opção era ignorada em silêncio e
  // a API respondia em inglês. Estes testes travam a regressão.
  it("usa a mensagem customizada em português no erro de tipo", async () => {
    const res = await request(app)
      .post("/api/v1/metas")
      .send({ ano: anoAtual, valor: "muito" });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain("O valor da meta deve ser um número.");
  });

  it("usa o locale pt-BR nos erros sem mensagem customizada", async () => {
    const res = await request(app).get("/api/v1/metas?ano=abc");

    expect(res.status).toBe(400);
    // "Tipo inválido: esperado número…" em vez de "Invalid input: expected…"
    expect(res.body.error).not.toMatch(/Invalid input/i);
    expect(res.body.error).toMatch(/inválido|número/i);
  });
});

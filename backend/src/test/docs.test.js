import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../app.js";

describe("Documentação (Swagger)", () => {
  it("GET /docs.json devolve a especificação OpenAPI", async () => {
    const res = await request(app).get("/docs.json");
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe("3.1.0");
    expect(res.body.info.title).toBe("API de Vendas");
    // As rotas principais estão documentadas, sob o prefixo versionado
    expect(res.body.paths).toHaveProperty("/api/v1/vendas");
    expect(res.body.paths).toHaveProperty("/api/v1/vendas/{id}");
    expect(res.body.paths).toHaveProperty("/api/v1/vendas/resumo");
    expect(res.body.paths).toHaveProperty("/api/v1/vendas/periodos");
    expect(res.body.paths).toHaveProperty("/api/v1/vendas/comparativo");
    expect(res.body.paths).toHaveProperty("/api/v1/metas/lote");
    // /health não versiona junto com os recursos
    expect(res.body.paths).toHaveProperty("/health");
  });

  it("gera os schemas a partir dos schemas Zod das rotas", async () => {
    const { schemas } = (await request(app).get("/docs.json")).body.components;

    // Os componentes saem dos schemas Zod (id definido em .meta()), não de um
    // objeto escrito à mão em paralelo.
    expect(Object.keys(schemas)).toEqual(
      expect.arrayContaining(["Venda", "VendaInput", "Meta", "MetasLoteInput"])
    );

    // Os limites de negócio vêm de config/regras.js e chegam à documentação
    // sem ninguém recopiá-los: se a regra mudar, a doc muda junto.
    expect(schemas.Venda.properties.mes).toMatchObject({
      type: "integer",
      minimum: 1,
      maximum: 12,
    });
    expect(schemas.VendaInput.required).toEqual(["mes", "valorVendido"]);
  });

  it("marca todas as rotas de escrita como protegidas por x-api-key", async () => {
    const { paths } = (await request(app).get("/docs.json")).body;
    const escritas = ["post", "put", "patch", "delete"];

    for (const [rota, operacoes] of Object.entries(paths)) {
      for (const metodo of escritas) {
        if (!operacoes[metodo]) continue;
        expect(
          operacoes[metodo].security,
          `${metodo.toUpperCase()} ${rota} sem security`
        ).toEqual([{ ApiKeyAuth: [] }]);
        expect(operacoes[metodo].responses).toHaveProperty("401");
      }
    }
  });

  it("GET /docs serve a interface do Swagger UI", async () => {
    // O swagger-ui-express redireciona /docs -> /docs/ e serve o HTML lá
    const res = await request(app).get("/docs/").redirects(1);
    expect(res.status).toBe(200);
    expect(res.text).toContain("swagger-ui");
  });
});

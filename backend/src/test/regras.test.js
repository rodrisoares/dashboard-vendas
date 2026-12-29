import { afterEach, describe, it, expect, vi } from "vitest";
import request from "supertest";
import app from "../app.js";
import Meta from "../models/Meta.js";
import VendaMensal from "../models/VendaMensal.js";
import { migrarValores } from "../services/migracaoValores.js";

const anoAtual = new Date().getFullYear();
const post = (rota, corpo) => request(app).post(`/api/v1${rota}`).send(corpo);

// Grava como o banco guardava antes do Decimal128, sem passar pelo Mongoose.
const gravarAntiga = (dados) =>
  VendaMensal.collection.insertOne({ ano: 2023, mes: 1, ...dados });

describe("Limite de ano com o servidor no ar", () => {
  afterEach(() => vi.useRealTimers());

  it("acompanha a virada do ano, sem reiniciar", async () => {
    const doisAnosDepois = { mes: 1, ano: anoAtual + 2, valorVendido: 10 };
    const antes = await post("/vendas", doisAnosDepois);
    expect(antes.status).toBe(400);
    expect(antes.body.error).toContain(`menor ou igual a ${anoAtual + 1}`);

    vi.useFakeTimers({ toFake: ["Date"], now: new Date(anoAtual + 1, 0, 2) });
    expect((await post("/vendas", doisAnosDepois)).status).toBe(201);
    expect((await post("/metas", { ano: anoAtual + 2, valor: 10 })).status).toBe(201);

    const semAno = await post("/vendas", { mes: 1, valorVendido: 10 });
    expect(semAno.body.ano).toBe(anoAtual + 1);
    const comparativo = await request(app).get("/api/v1/vendas/comparativo");
    expect(comparativo.body.anos).toEqual([anoAtual + 1]);
  });
});

describe("Formato dos erros", () => {
  it("aponta cada campo inválido", async () => {
    const res = await post("/vendas", { mes: 13, valorVendido: -1 });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      codigo: "VALIDACAO",
      campos: [
        { campo: "mes", mensagem: "O mês deve ser entre 1 e 12." },
        { campo: "valorVendido", mensagem: "O valor vendido não pode ser negativo." },
      ],
    });
  });

  it("aponta o item dentro de um lote", async () => {
    const res = await request(app)
      .put("/api/v1/metas/lote")
      .send({ ano: anoAtual, metas: [{ mes: 1, valor: 10 }, { mes: 2, valor: -1 }] });
    expect(res.body.campos.map((c) => c.campo)).toEqual(["metas.1.valor"]);
  });

  it("identifica o registro duplicado e o período", async () => {
    await Meta.syncIndexes();
    await post("/metas", { ano: anoAtual, mes: 3, valor: 1 });
    const res = await post("/metas", { ano: anoAtual, mes: 3, valor: 2 });
    expect(res.status).toBe(409);
    expect(res.body.codigo).toBe("DUPLICADO");
    expect(res.body.campos.map((c) => c.campo)).toEqual(["ano", "mes"]);
  });

  it.each([
    ["/api/v1/vendas/123", 400, "ID_INVALIDO"],
    ["/api/v1/vendas/64b7f0f0f0f0f0f0f0f0f0f0", 404, "NAO_ENCONTRADO"],
    ["/nada", 404, "ROTA_NAO_ENCONTRADA"],
  ])("GET %s → %d %s, sem campos", async (rota, status, codigo) => {
    const res = await request(app).get(rota);
    expect(res.status).toBe(status);
    expect(res.body).toEqual({ error: expect.any(String), codigo });
  });

  it("trata JSON malformado e corpo grande como erro do cliente", async () => {
    const enviar = (corpo) =>
      request(app)
        .post("/api/v1/vendas")
        .set("Content-Type", "application/json")
        .send(corpo);
    const malformado = await enviar("{mes:");
    expect([malformado.status, malformado.body.codigo]).toEqual([400, "JSON_INVALIDO"]);
    const grande = await enviar(JSON.stringify({ x: "a".repeat(20_000) }));
    expect([grande.status, grande.body.codigo]).toEqual([413, "CORPO_GRANDE_DEMAIS"]);
  });
});

describe("Recusas do Express e dos filtros", () => {
  it("trata URL malformada e charset desconhecido como erro do cliente", async () => {
    const url = await request(app).get("/api/v1/vendas/%E0%A4%A");
    expect([url.status, url.body.codigo]).toEqual([400, "REQUISICAO_INVALIDA"]);
    const charset = await request(app)
      .post("/api/v1/vendas")
      .set("Content-Type", "application/json; charset=xyz")
      .send("{}");
    expect([charset.status, charset.body.codigo]).toEqual([415, "FORMATO_NAO_SUPORTADO"]);
  });

  it.each([
    ["mes=13", "O mês deve ser entre 1 e 12."],
    ["ano=2026.5", "O ano deve ser inteiro."],
    ["page=1.5", "A página deve ser um número inteiro."],
    ["limit=500", "O limite deve ser entre 1 e 100."],
  ])("explica o filtro inválido %s", async (query, mensagem) => {
    const res = await request(app).get(`/api/v1/vendas?${query}`);
    expect(res.status).toBe(400);
    expect(res.body.campos[0].mensagem).toBe(mensagem);
  });
});

describe("Valores em Decimal128", () => {
  it("grava decimal e devolve número, sem campos extras", async () => {
    const res = await post("/vendas", { mes: 1, ano: 2023, valorVendido: 0.1 });
    expect(res.body.valorVendido).toBe(0.1);
    expect(res.body).not.toHaveProperty("id");

    const [bruta] = await VendaMensal.collection.find().toArray();
    expect(bruta.valorVendido._bsontype).toBe("Decimal128");
    expect(bruta.valorVendido.toString()).toBe("0.1");
  });

  it("também grava decimal na edição e no lote de metas", async () => {
    const { body } = await post("/vendas", { mes: 1, ano: 2023, valorVendido: 1 });
    const editada = await request(app)
      .put(`/api/v1/vendas/${body._id}`)
      .send({ valorVendido: 19.99 });
    expect(editada.body.valorVendido).toBe(19.99);
    await request(app)
      .put("/api/v1/metas/lote")
      .send({ ano: 2023, metas: [{ mes: 1, valor: 0.3 }] });

    const [venda] = await VendaMensal.collection.find().toArray();
    const [meta] = await Meta.collection.find().toArray();
    expect(venda.valorVendido.toString()).toBe("19.99");
    expect(meta.valor.toString()).toBe("0.3");
  });

  it.each([
    [10.555, "duas casas"],
    [1e12, "valor máximo"],
  ])("recusa %d", async (valorVendido, texto) => {
    const res = await post("/vendas", { mes: 1, valorVendido });
    expect(res.status).toBe(400);
    expect(res.body.campos).toEqual([
      { campo: "valorVendido", mensagem: expect.stringContaining(texto) },
    ]);
  });

  it("soma sem erro de arredondamento, misturando registros antigos e novos", async () => {
    // Em ponto flutuante, 0,1 + 0,2 + 0,7 + 1,1 + 2,2 dá 4,300000000000001.
    for (const valorVendido of [0.1, 0.7, 2.2]) await gravarAntiga({ valorVendido });
    await post("/vendas", { mes: 1, ano: 2023, valorVendido: 0.2 });
    await post("/vendas", { mes: 2, ano: 2023, valorVendido: 1.1 });

    const lista = await request(app).get("/api/v1/vendas");
    expect(lista.body.valorTotal).toBe(4.3);
    expect(lista.body.valorMedio).toBe(0.86);
    expect(lista.body.totaisPorAno[0].total).toBe(4.3);
    const resumo = await request(app).get("/api/v1/vendas/resumo?ano=2023");
    expect(resumo.body.map((r) => r.total)).toEqual([3.2, 1.1]);
    const comparativo = await request(app).get("/api/v1/vendas/comparativo?ano=2023");
    expect(comparativo.body.series[0].total).toBe(4.3);
  });

  it("lê registro antigo com mais de duas casas arredondado", async () => {
    await gravarAntiga({ valorVendido: 10.556 });
    const res = await request(app).get("/api/v1/vendas");
    expect(res.body.dados[0].valorVendido).toBe(10.56);
    expect(res.body.valorTotal).toBe(10.56);
  });

  it("filtra e ordena registros antigos e novos juntos", async () => {
    await gravarAntiga({ valorVendido: 1500.1 }); // em Double, 1500,0999…
    await post("/vendas", { mes: 2, ano: 2023, valorVendido: 1500.1 });
    await post("/vendas", { mes: 3, ano: 2023, valorVendido: 1500.09 });
    await gravarAntiga({ mes: 4, valorVendido: 1500.11 });

    const res = await request(app).get(
      "/api/v1/vendas?valorMin=1500.10&valorMax=1500.10"
    );
    expect(res.body.dados.map((v) => v.valorVendido)).toEqual([1500.1, 1500.1]);
    const ordenada = await request(app).get("/api/v1/vendas?sort=valorVendido");
    expect(ordenada.body.dados.map((v) => v.valorVendido)).toEqual([
      1500.09, 1500.1, 1500.1, 1500.11,
    ]);
  });
});

describe("Migração dos valores antigos", () => {
  it("converte só o que falta, sem mexer na data de alteração", async () => {
    const updatedAt = new Date("2024-01-02T03:04:05Z");
    await gravarAntiga({ valorVendido: 0.1 + 0.2, updatedAt });
    await gravarAntiga({ mes: 2, valorVendido: 150, updatedAt });
    await post("/vendas", { mes: 3, ano: 2023, valorVendido: 5 });

    const vendas = (r) => r.find((x) => x.colecao === VendaMensal.collection.name);
    expect(vendas(await migrarValores({ simular: true }))).toMatchObject({
      pendentes: 2,
      convertidos: 0,
    });
    expect(vendas(await migrarValores())).toMatchObject({ convertidos: 2 });
    expect(vendas(await migrarValores())).toMatchObject({ pendentes: 0 });

    const docs = await VendaMensal.collection.find().sort({ mes: 1 }).toArray();
    expect(docs.map((d) => Number(d.valorVendido.toString()))).toEqual([0.3, 150, 5]);
    expect(docs[0].updatedAt).toEqual(updatedAt);
  });
});

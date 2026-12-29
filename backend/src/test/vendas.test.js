import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../app.js";
import VendaMensal from "../models/VendaMensal.js";

const anoAtual = new Date().getFullYear();

// Helper: cria uma venda direto no banco (sem passar pela API)
const criarVenda = (dados) =>
  VendaMensal.create({ mes: 1, ano: anoAtual, valorVendido: 100, ...dados });

describe("GET /health", () => {
  it("responde com status ok e o estado do banco quando conectado", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", banco: "conectado" });
    expect(typeof res.body.uptime).toBe("number");
  });
});

describe("GET /vendas", () => {
  it("retorna envelope com dados vazios e paginação zerada quando não há vendas", async () => {
    const res = await request(app).get("/api/v1/vendas");
    expect(res.status).toBe(200);
    expect(res.body.dados).toEqual([]);
    expect(res.body.paginacao).toMatchObject({
      total: 0,
      pagina: 1,
      totalPaginas: 0,
      temAnterior: false,
      temProxima: false,
    });
  });

  it("lista as vendas cadastradas ordenadas por ano", async () => {
    await criarVenda({ mes: 3, ano: 2023, valorVendido: 300 });
    await criarVenda({ mes: 1, ano: 2022, valorVendido: 100 });

    const res = await request(app).get("/api/v1/vendas");
    expect(res.status).toBe(200);
    expect(res.body.dados).toHaveLength(2);
    expect(res.body.dados[0].ano).toBe(2022);
    // __v (versionKey do Mongoose) não deve vazar na resposta
    expect(res.body.dados[0]).not.toHaveProperty("__v");
  });

  it("pagina por padrão (limite 50) mesmo sem page/limit na query", async () => {
    // Sem paginação padrão, esta chamada devolveria a coleção inteira — o
    // payload cresceria junto com o banco, sem teto.
    await VendaMensal.insertMany(
      Array.from({ length: 55 }, (_, i) => ({
        mes: (i % 12) + 1,
        ano: 2020,
        valorVendido: 10,
      }))
    );

    const res = await request(app).get("/api/v1/vendas");
    expect(res.status).toBe(200);
    expect(res.body.dados).toHaveLength(50);
    expect(res.body.paginacao).toMatchObject({
      total: 55,
      pagina: 1,
      limite: 50,
      totalPaginas: 2,
      temProxima: true,
    });
  });

  it("filtra por ano via query string", async () => {
    await criarVenda({ ano: 2022 });
    await criarVenda({ ano: 2023 });

    const res = await request(app).get("/api/v1/vendas?ano=2023");
    expect(res.status).toBe(200);
    expect(res.body.dados).toHaveLength(1);
    expect(res.body.dados[0].ano).toBe(2023);
  });

  it("ordena pela última alteração", async () => {
    const editada = await criarVenda({ mes: 1 });
    await criarVenda({ mes: 2 });
    await request(app).put(`/api/v1/vendas/${editada._id}`).send({ valorVendido: 5 });

    const res = await request(app).get("/api/v1/vendas?sort=updatedAt&order=desc");
    expect(res.status).toBe(200);
    expect(res.body.dados.map((v) => v.mes)).toEqual([1, 2]);
  });

  it("rejeita query param inválido (order fora do enum) com 400", async () => {
    const res = await request(app).get("/api/v1/vendas?order=cima");
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it("devolve metadados de paginação quando page/limit são informados", async () => {
    await criarVenda({ mes: 1 });
    await criarVenda({ mes: 2 });
    await criarVenda({ mes: 3 });

    const res = await request(app).get("/api/v1/vendas?page=1&limit=2");
    expect(res.status).toBe(200);
    expect(res.body.dados).toHaveLength(2);
    expect(res.body.paginacao).toMatchObject({
      total: 3,
      pagina: 1,
      limite: 2,
      totalPaginas: 2,
      temAnterior: false,
      temProxima: true,
    });
  });

  it("marca temProxima false e temAnterior true na última página", async () => {
    await criarVenda({ mes: 1 });
    await criarVenda({ mes: 2 });
    await criarVenda({ mes: 3 });

    const res = await request(app).get("/api/v1/vendas?page=2&limit=2");
    expect(res.status).toBe(200);
    expect(res.body.paginacao).toMatchObject({
      pagina: 2,
      temAnterior: true,
      temProxima: false,
    });
  });
});

describe("GET /vendas — faixa de valor e total do filtro", () => {
  const semear = async () => {
    for (const valorVendido of [100, 200, 300, 400]) {
      await criarVenda({ ano: 2023, valorVendido });
    }
    await criarVenda({ ano: 2022, valorVendido: 250 });
  };

  it("filtra pela faixa, com os limites inclusos", async () => {
    await semear();
    const res = await request(app).get(
      "/api/v1/vendas?ano=2023&valorMin=200&valorMax=300&sort=valorVendido"
    );
    expect(res.status).toBe(200);
    expect(res.body.dados.map((v) => v.valorVendido)).toEqual([200, 300]);
    expect(res.body.valorTotal).toBe(500);
  });

  it("aceita só um dos limites, inclusive zero", async () => {
    await semear();
    const minimo = await request(app).get("/api/v1/vendas?valorMin=300");
    expect(minimo.body.paginacao.total).toBe(2);
    const zero = await request(app).get("/api/v1/vendas?valorMax=0");
    expect(zero.body.paginacao.total).toBe(0);
  });

  it("soma o filtro inteiro, e não só a página", async () => {
    await semear();
    const res = await request(app).get("/api/v1/vendas?ano=2023&limit=1");
    expect(res.body.dados).toHaveLength(1);
    expect(res.body.valorTotal).toBe(1000);
  });

  it("devolve a média e o subtotal por ano do filtro inteiro", async () => {
    await semear();
    const res = await request(app).get("/api/v1/vendas?valorMin=200&limit=1");
    expect(res.body.valorMedio).toBe(287.5); // (200 + 300 + 400 + 250) / 4
    expect(res.body.totaisPorAno).toEqual([
      { ano: 2022, total: 250, quantidade: 1 },
      { ano: 2023, total: 900, quantidade: 3 },
    ]);
  });

  it("devolve total zero sem registros", async () => {
    const res = await request(app).get("/api/v1/vendas");
    expect(res.body).toMatchObject({ valorTotal: 0, valorMedio: 0, totaisPorAno: [] });
  });

  it.each(["valorMin=500&valorMax=100", "valorMin=abc", "valorMax=-1"])(
    "rejeita ?%s com 400",
    async (query) => {
      const res = await request(app).get(`/api/v1/vendas?${query}`);
      expect(res.status).toBe(400);
    }
  );
});

describe("GET /vendas — paginação com empates", () => {
  it.each(["valorVendido", "mes", "ano"])(
    "percorre todas as páginas por %s sem repetir nem perder registros",
    async (campo) => {
      await VendaMensal.insertMany(
        Array.from({ length: 25 }, () => ({ mes: 1, ano: 2023, valorVendido: 10 }))
      );
      const esperados = (await VendaMensal.find().sort({ _id: -1 })).map((v) =>
        v._id.toString()
      );

      const ids = [];
      for (const page of [1, 2, 3]) {
        const res = await request(app).get(
          `/api/v1/vendas?sort=${campo}&order=desc&limit=10&page=${page}`
        );
        ids.push(...res.body.dados.map((v) => v._id));
      }

      // A ordem exata comprova o desempate por _id, e não só a sorte do banco.
      expect(ids).toEqual(esperados);
    }
  );
});

describe("Cache das agregações", () => {
  it.each(["resumo", "comparativo", "periodos"])(
    "/%s exige revalidação e responde 304 só enquanto nada muda",
    async (rota) => {
      const url = `/api/v1/vendas/${rota}`;
      await criarVenda({ mes: 1 });

      const primeira = await request(app).get(url);
      expect(primeira.headers["cache-control"]).toBe("private, no-cache");

      const etag = primeira.headers.etag;
      const semMudanca = await request(app).get(url).set("If-None-Match", etag);
      expect(semMudanca.status).toBe(304);

      await criarVenda({ mes: 2 });
      const aposSalvar = await request(app).get(url).set("If-None-Match", etag);
      expect(aposSalvar.status).toBe(200);
    }
  );
});

describe("GET /vendas/resumo", () => {
  it("agrega os valores somados por mês/ano", async () => {
    await criarVenda({ mes: 1, ano: 2023, valorVendido: 100 });
    await criarVenda({ mes: 1, ano: 2023, valorVendido: 50 });
    await criarVenda({ mes: 2, ano: 2023, valorVendido: 200 });

    const res = await request(app).get("/api/v1/vendas/resumo?ano=2023");
    expect(res.status).toBe(200);
    const janeiro = res.body.find((r) => r.mes === 1);
    expect(janeiro).toMatchObject({ ano: 2023, mes: 1, total: 150, quantidade: 2 });
  });
});

describe("GET /vendas/comparativo", () => {
  it("com ?ano= devolve uma série com totais mensais e variação YoY", async () => {
    await criarVenda({ mes: 1, ano: 2023, valorVendido: 100 });
    await criarVenda({ mes: 1, ano: 2024, valorVendido: 150 });
    await criarVenda({ mes: 2, ano: 2023, valorVendido: 200 });

    const res = await request(app).get("/api/v1/vendas/comparativo?ano=2024");
    expect(res.status).toBe(200);
    expect(res.body.anos).toEqual([2024]);
    expect(res.body.series).toHaveLength(1);

    const s2024 = res.body.series[0];
    expect(s2024.ano).toBe(2024);
    expect(s2024.valores).toHaveLength(12);
    expect(s2024.valores[0]).toBe(150); // Janeiro
    expect(s2024.valores[1]).toBe(0); // Fevereiro (sem venda em 2024)
    expect(s2024.total).toBe(150);
    // Total 2023 = 300 (100 + 200) => (150 - 300) / 300 = -50%
    expect(s2024.variacao).toBe(-50);
  });

  it("com ?anos= devolve uma série por ano, cada uma com sua variação", async () => {
    await criarVenda({ mes: 1, ano: 2023, valorVendido: 100 });
    await criarVenda({ mes: 2, ano: 2023, valorVendido: 200 });
    await criarVenda({ mes: 1, ano: 2024, valorVendido: 150 });

    const res = await request(app).get("/api/v1/vendas/comparativo?anos=2023,2024");
    expect(res.status).toBe(200);
    expect(res.body.anos).toEqual([2023, 2024]);
    expect(res.body.series).toHaveLength(2);

    const s2023 = res.body.series.find((s) => s.ano === 2023);
    expect(s2023.total).toBe(300);
    expect(s2023.variacao).toBeNull(); // sem base (2022 = 0)

    const s2024 = res.body.series.find((s) => s.ano === 2024);
    expect(s2024.total).toBe(150);
    expect(s2024.variacao).toBe(-50);
  });

  it("devolve variacao null quando não há base de comparação (ano anterior 0)", async () => {
    await criarVenda({ mes: 3, ano: 2024, valorVendido: 500 });

    const res = await request(app).get("/api/v1/vendas/comparativo?ano=2024");
    expect(res.status).toBe(200);
    expect(res.body.series[0]).toMatchObject({ total: 500, variacao: null });
  });

  it("compara o ano corrente só até o último mês lançado", async () => {
    for (let mes = 1; mes <= 12; mes++) {
      await criarVenda({ mes, ano: anoAtual - 1, valorVendido: 100 });
    }
    await criarVenda({ mes: 1, ano: anoAtual, valorVendido: 150 });
    await criarVenda({ mes: 3, ano: anoAtual, valorVendido: 300 });

    const res = await request(app).get(`/api/v1/vendas/comparativo?ano=${anoAtual}`);
    // 450 contra Jan–Mar do ano anterior (300) = +50%; contra o ano inteiro
    // (1200) daria uma queda que não existe.
    expect(res.body.series[0]).toMatchObject({
      total: 450,
      variacao: 50,
      mesFinalComparado: 3,
    });
  });

  it("não inventa queda no ano corrente ainda sem lançamentos", async () => {
    await criarVenda({ mes: 1, ano: anoAtual - 1, valorVendido: 100 });
    const res = await request(app).get(`/api/v1/vendas/comparativo?ano=${anoAtual}`);
    expect(res.body.series[0]).toMatchObject({ variacao: null, mesFinalComparado: 0 });
  });

  it("acima de 10 anos, mantém os mais recentes", async () => {
    const anos = Array.from({ length: 12 }, (_, i) => 2010 + i);
    const res = await request(app).get(`/api/v1/vendas/comparativo?anos=${anos.join(",")}`);
    expect(res.body.anos).toEqual(anos.slice(2));
  });

  it("assume o ano atual quando ano/anos são omitidos", async () => {
    const res = await request(app).get("/api/v1/vendas/comparativo");
    expect(res.status).toBe(200);
    expect(res.body.anos).toEqual([anoAtual]);
    expect(res.body.series[0].ano).toBe(anoAtual);
  });

  it("deduplica e ordena os anos informados", async () => {
    const res = await request(app).get("/api/v1/vendas/comparativo?anos=2024,2023,2024");
    expect(res.status).toBe(200);
    expect(res.body.anos).toEqual([2023, 2024]);
  });

  it("rejeita ano não numérico com 400", async () => {
    const res = await request(app).get("/api/v1/vendas/comparativo?ano=abc");
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it("rejeita lista de anos inválida com 400", async () => {
    const res = await request(app).get("/api/v1/vendas/comparativo?anos=2023,abc");
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });
});

describe("POST /vendas", () => {
  it("cria uma venda válida", async () => {
    const res = await request(app)
      .post("/api/v1/vendas")
      .send({ mes: 5, ano: anoAtual, valorVendido: 999.9 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ mes: 5, ano: anoAtual, valorVendido: 999.9 });
    expect(res.body._id).toBeDefined();
  });

  it("assume o ano atual quando o ano é omitido (default do schema)", async () => {
    const res = await request(app)
      .post("/api/v1/vendas")
      .send({ mes: 7, valorVendido: 500 });

    expect(res.status).toBe(201);
    expect(res.body.ano).toBe(anoAtual);
  });

  it("rejeita mês fora do intervalo com 400", async () => {
    const res = await request(app)
      .post("/api/v1/vendas")
      .send({ mes: 13, valorVendido: 100 });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it("rejeita valorVendido negativo com 400", async () => {
    const res = await request(app)
      .post("/api/v1/vendas")
      .send({ mes: 4, valorVendido: -1 });

    expect(res.status).toBe(400);
  });
});

describe("PUT /vendas/:id", () => {
  it("atualiza uma venda existente", async () => {
    const venda = await criarVenda({ valorVendido: 100 });

    const res = await request(app)
      .put(`/api/v1/vendas/${venda._id}`)
      .send({ valorVendido: 250 });

    expect(res.status).toBe(200);
    expect(res.body.valorVendido).toBe(250);
  });

  it("retorna 404 para id inexistente", async () => {
    const idInexistente = "64b7f0f0f0f0f0f0f0f0f0f0";
    const res = await request(app)
      .put(`/api/v1/vendas/${idInexistente}`)
      .send({ valorVendido: 10 });

    expect(res.status).toBe(404);
  });

  it("retorna 400 para id em formato inválido", async () => {
    const res = await request(app).put("/api/v1/vendas/123").send({ valorVendido: 10 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("ID inválido.");
  });
});

describe("DELETE /vendas/:id", () => {
  it("remove uma venda existente", async () => {
    const venda = await criarVenda({});

    const res = await request(app).delete(`/api/v1/vendas/${venda._id}`);
    expect(res.status).toBe(200);

    const conferindo = await VendaMensal.findById(venda._id);
    expect(conferindo).toBeNull();
  });

  it("retorna 404 ao remover id inexistente", async () => {
    const res = await request(app).delete("/api/v1/vendas/64b7f0f0f0f0f0f0f0f0f0f0");
    expect(res.status).toBe(404);
  });
});

describe("GET /vendas/resumo — recorte de período", () => {
  const semearAno = async (ano) => {
    for (let mes = 1; mes <= 12; mes++) {
      await criarVenda({ mes, ano, valorVendido: mes * 10 });
    }
  };

  it("recorta os meses com ?de= e ?ate=", async () => {
    await semearAno(2023);

    const res = await request(app).get("/api/v1/vendas/resumo?ano=2023&de=3&ate=6");
    expect(res.status).toBe(200);
    expect(res.body.map((r) => r.mes)).toEqual([3, 4, 5, 6]);
  });

  it("aceita só ?de= (do mês em diante) e só ?ate= (até o mês)", async () => {
    await semearAno(2023);

    const daMetade = await request(app).get("/api/v1/vendas/resumo?ano=2023&de=10");
    expect(daMetade.body.map((r) => r.mes)).toEqual([10, 11, 12]);

    const ateOTerceiro = await request(app).get("/api/v1/vendas/resumo?ano=2023&ate=3");
    expect(ateOTerceiro.body.map((r) => r.mes)).toEqual([1, 2, 3]);
  });

  it("sem de/ate devolve o período inteiro (comportamento anterior)", async () => {
    await semearAno(2023);

    const res = await request(app).get("/api/v1/vendas/resumo?ano=2023");
    expect(res.body).toHaveLength(12);
  });

  it("rejeita mês fora do intervalo com 400", async () => {
    const res = await request(app).get("/api/v1/vendas/resumo?de=0");
    expect(res.status).toBe(400);
  });

  it("rejeita intervalo invertido (de > ate) com 400", async () => {
    const res = await request(app).get("/api/v1/vendas/resumo?de=8&ate=2");
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/inicial não pode ser maior/i);
  });
});

describe("GET /vendas/periodos", () => {
  it("devolve os anos com vendas e os meses de cada um, ordenados", async () => {
    await criarVenda({ mes: 5, ano: 2024 });
    await criarVenda({ mes: 1, ano: 2024 });
    await criarVenda({ mes: 1, ano: 2024 }); // mesmo mês, não duplica
    await criarVenda({ mes: 12, ano: 2022 });

    const res = await request(app).get("/api/v1/vendas/periodos");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { ano: 2022, meses: [12] },
      { ano: 2024, meses: [1, 5] },
    ]);
  });

  it("devolve lista vazia quando não há vendas", async () => {
    const res = await request(app).get("/api/v1/vendas/periodos");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe("Identificador de correlação", () => {
  it("devolve um x-request-id em toda resposta", async () => {
    const res = await request(app).get("/health");
    expect(res.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("reaproveita o id enviado pelo cliente (rastreio entre serviços)", async () => {
    const res = await request(app)
      .get("/health")
      .set("x-request-id", "trace-abc-123");
    expect(res.headers["x-request-id"]).toBe("trace-abc-123");
  });

  it("descarta um id malformado e gera o seu próprio", async () => {
    // Cabeçalho é entrada do usuário: não pode injetar conteúdo arbitrário
    // na trilha de logs.
    const res = await request(app)
      .get("/health")
      .set("x-request-id", "id com espaços e ; ponto-e-vírgula");
    expect(res.headers["x-request-id"]).not.toBe("id com espaços e ; ponto-e-vírgula");
    expect(res.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("Rotas não versionadas", () => {
  it("responde 404 nas rotas antigas sem o prefixo /api/v1", async () => {
    const res = await request(app).get("/vendas");
    expect(res.status).toBe(404);
  });
});

describe("DELETE /vendas/lote", () => {
  it("remove vários registros numa requisição só", async () => {
    const a = await criarVenda({ mes: 1 });
    const b = await criarVenda({ mes: 2 });
    const c = await criarVenda({ mes: 3 });

    const res = await request(app)
      .delete("/api/v1/vendas/lote")
      .send({ ids: [a._id.toString(), b._id.toString()] });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ removidas: 2 });

    // O que não estava no lote continua lá.
    expect(await VendaMensal.findById(c._id)).not.toBeNull();
    expect(await VendaMensal.countDocuments()).toBe(1);
  });

  it("ignora ids inexistentes em vez de falhar", async () => {
    const a = await criarVenda({ mes: 1 });

    const res = await request(app)
      .delete("/api/v1/vendas/lote")
      .send({ ids: [a._id.toString(), "64b7f0f0f0f0f0f0f0f0f0f0"] });

    expect(res.status).toBe(200);
    // Um id já removido por outra aba não deve derrubar o lote inteiro.
    expect(res.body.removidas).toBe(1);
  });

  it("rejeita lote vazio com 400", async () => {
    const res = await request(app).delete("/api/v1/vendas/lote").send({ ids: [] });
    expect(res.status).toBe(400);
  });

  it("rejeita id malformado com 400", async () => {
    const res = await request(app)
      .delete("/api/v1/vendas/lote")
      .send({ ids: ["nao-e-um-object-id"] });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/ID inválido/i);
  });

  it("rejeita ids repetidos com 400", async () => {
    const a = await criarVenda({ mes: 1 });
    const id = a._id.toString();

    const res = await request(app)
      .delete("/api/v1/vendas/lote")
      .send({ ids: [id, id] });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/repetidos/i);
  });

  it("rejeita lote acima do teto com 400", async () => {
    const ids = Array.from({ length: 101 }, (_, i) =>
      String(i).padStart(24, "0")
    );
    const res = await request(app).delete("/api/v1/vendas/lote").send({ ids });
    expect(res.status).toBe(400);
  });

  it("não é confundido com DELETE /vendas/:id", async () => {
    // "lote" não é um ObjectId: sem a rota vir antes de /:id, cairia no
    // validarId e voltaria 400.
    const res = await request(app)
      .delete("/api/v1/vendas/lote")
      .send({ ids: ["64b7f0f0f0f0f0f0f0f0f0f0"] });
    expect(res.status).toBe(200);
  });
});

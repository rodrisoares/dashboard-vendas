/**
 * Especificação OpenAPI da API de Vendas, GERADA a partir dos schemas Zod que
 * as rotas já usam para validar (zod-openapi). É servida como UI interativa em
 * GET /docs e como JSON puro em GET /docs.json (útil para importar em
 * ferramentas como Postman/Insomnia).
 *
 * Antes este arquivo era um objeto escrito à mão descrevendo cada campo de
 * cada recurso — uma segunda definição do contrato, que divergiria da
 * implementação na primeira mudança que alguém esquecesse de replicar. Agora
 * os tipos, limites, obrigatoriedades e exemplos vêm dos próprios schemas
 * (src/schemas/*), e aqui fica só o que é específico de documentação: quais
 * rotas existem, o que cada uma faz e quais respostas devolve.
 */

import { createDocument } from "zod-openapi";
import { env } from "./env.js";
import { PREFIXO_API, rotaApi } from "./api.js";
import { erroSchema, idParamSchema, inteiro } from "../schemas/comuns.js";
import {
  comparativoQuerySchema,
  comparativoSchema,
  exclusaoLoteResultadoSchema,
  excluirLoteSchema,
  listarQuerySchema,
  periodoAnoSchema,
  resumoItemSchema,
  resumoQuerySchema,
  vendaCreateSchema,
  vendaSchema,
  vendaUpdateSchema,
  vendasPaginadasSchema,
} from "../schemas/vendaSchema.js";
import {
  listarMetasQuerySchema,
  metaCreateSchema,
  metaSchema,
  metaUpdateSchema,
  metasLoteResultadoSchema,
  metasLoteSchema,
} from "../schemas/metaSchema.js";
import { z } from "zod";

const PORT = env.PORT;

/** Resposta JSON com um schema Zod. */
const json = (description, schema) => ({
  description,
  content: { "application/json": { schema } },
});

/** Corpo de requisição JSON obrigatório. */
const corpo = (schema) => ({
  required: true,
  content: { "application/json": { schema } },
});

const REF = {
  invalido: { $ref: "#/components/responses/Invalido" },
  naoEncontrada: { $ref: "#/components/responses/NaoEncontrada" },
  naoAutorizado: { $ref: "#/components/responses/NaoAutorizado" },
};

// Schema do healthcheck: não tem entrada correspondente nas rotas (é montado
// direto no app.js), então vive aqui mesmo.
const saudeSchema = z
  .object({
    status: z.enum(["ok", "degradado"]).meta({ example: "ok" }),
    banco: z
      .enum(["conectado", "conectando", "desconectando", "desconectado", "desconhecido"])
      .meta({ example: "conectado" }),
    uptime: inteiro({
      description: "Segundos desde a subida do processo.",
      example: 1280,
    }),
  })
  .meta({ id: "Saude" });

const paths = {
  "/health": {
    get: {
      tags: ["Sistema"],
      summary: "Healthcheck",
      description:
        "Fora do prefixo versionado: é consumido por orquestradores, não é recurso de negócio. Responde 503 quando a conexão com o MongoDB não está estabelecida, para o orquestrador parar de mandar tráfego a uma instância que só devolveria erro.",
      responses: {
        200: json("Servidor no ar e banco conectado", saudeSchema),
        503: json("Servidor no ar, mas sem banco", saudeSchema),
      },
    },
  },

  [rotaApi("/vendas")]: {
    get: {
      tags: ["Vendas"],
      summary: "Lista vendas",
      description:
        "Devolve sempre { dados, paginacao, valorTotal, valorMedio, totaisPorAno }. A resposta é sempre paginada: sem page/limit, traz a primeira página com 50 registros.",
      requestParams: { query: listarQuerySchema },
      responses: {
        200: json("Lista paginada", vendasPaginadasSchema),
        400: REF.invalido,
      },
    },
    post: {
      tags: ["Vendas"],
      summary: "Cria uma venda",
      requestBody: corpo(vendaCreateSchema),
      responses: {
        201: json("Venda criada", vendaSchema),
        400: REF.invalido,
      },
    },
  },

  [rotaApi("/vendas/resumo")]: {
    get: {
      tags: ["Vendas"],
      summary: "Resumo agregado por mês/ano",
      description:
        "Soma os valores vendidos agrupando por mês e ano (agregação no MongoDB). `de`/`ate` recortam o intervalo de meses, para o cliente pedir só o período que vai exibir.",
      requestParams: { query: resumoQuerySchema },
      responses: {
        200: json("Vendas somadas por mês/ano", z.array(resumoItemSchema)),
        400: REF.invalido,
      },
    },
  },

  [rotaApi("/vendas/periodos")]: {
    get: {
      tags: ["Vendas"],
      summary: "Anos com vendas e os meses de cada um",
      description:
        "Uma linha por ano. Serve para o cliente montar os seletores de período sem precisar baixar o resumo completo — informação que um resumo já recortado por ano/de/ate não carrega.",
      responses: {
        200: json("Períodos disponíveis", z.array(periodoAnoSchema)),
      },
    },
  },

  [rotaApi("/vendas/comparativo")]: {
    get: {
      tags: ["Vendas"],
      summary: "Comparativo entre anos (YoY)",
      description:
        "Para cada ano selecionado devolve os 12 totais mensais, o total do ano e a variação percentual contra o ano imediatamente anterior (no ano corrente, só até o último mês com lançamento). Aceita ?anos= (lista) ou ?ano= (único); sem nenhum dos dois, assume o ano atual.",
      requestParams: { query: comparativoQuerySchema },
      responses: {
        200: json("Séries por ano", comparativoSchema),
        400: REF.invalido,
      },
    },
  },

  [rotaApi("/vendas/lote")]: {
    delete: {
      tags: ["Vendas"],
      summary: "Remove vários registros de uma vez",
      description:
        "Uma única operação no banco (deleteMany). Existe para a seleção múltipla da tela de gestão não virar uma requisição por linha, o que esgotaria a cota de escrita do usuário. Ids inexistentes são ignorados — o resultado informa quantos foram realmente removidos.",
      requestBody: corpo(excluirLoteSchema),
      responses: {
        200: json("Lote removido", exclusaoLoteResultadoSchema),
        400: REF.invalido,
      },
    },
  },

  [rotaApi("/vendas/{id}")]: {
    get: {
      tags: ["Vendas"],
      summary: "Busca uma venda por id",
      requestParams: { path: idParamSchema },
      responses: {
        200: json("Venda encontrada", vendaSchema),
        400: REF.invalido,
        404: REF.naoEncontrada,
      },
    },
    put: {
      tags: ["Vendas"],
      summary: "Atualiza uma venda (parcial)",
      requestParams: { path: idParamSchema },
      requestBody: corpo(vendaUpdateSchema),
      responses: {
        200: json("Venda atualizada", vendaSchema),
        400: REF.invalido,
        404: REF.naoEncontrada,
      },
    },
    delete: {
      tags: ["Vendas"],
      summary: "Remove uma venda",
      requestParams: { path: idParamSchema },
      responses: {
        200: json("Venda removida", vendaSchema),
        400: REF.invalido,
        404: REF.naoEncontrada,
      },
    },
  },

  [rotaApi("/metas")]: {
    get: {
      tags: ["Metas"],
      summary: "Lista as metas (anuais e mensais)",
      requestParams: { query: listarMetasQuerySchema },
      responses: {
        200: json("Metas do filtro", z.array(metaSchema)),
        400: REF.invalido,
      },
    },
    post: {
      tags: ["Metas"],
      summary: "Cria uma meta",
      description:
        "Há no máximo uma meta por período (índice único { ano, mes }): repetir o período devolve 409.",
      requestBody: corpo(metaCreateSchema),
      responses: {
        201: json("Meta criada", metaSchema),
        400: REF.invalido,
        409: json("Já existe meta para este período", erroSchema),
      },
    },
  },

  [rotaApi("/metas/lote")]: {
    put: {
      tags: ["Metas"],
      summary: "Salva várias metas mensais de um ano de uma vez",
      description:
        "Aplica o lote numa única operação no banco (bulkWrite): valores positivos criam ou atualizam a meta do mês, valores null/0 removem. Usado pelo editor de metas mensais, que antes fazia uma requisição por mês.",
      requestBody: corpo(metasLoteSchema),
      responses: {
        200: json("Lote aplicado", metasLoteResultadoSchema),
        400: REF.invalido,
      },
    },
  },

  [rotaApi("/metas/{id}")]: {
    get: {
      tags: ["Metas"],
      summary: "Busca uma meta por id",
      requestParams: { path: idParamSchema },
      responses: {
        200: json("Meta encontrada", metaSchema),
        400: REF.invalido,
        404: REF.naoEncontrada,
      },
    },
    put: {
      tags: ["Metas"],
      summary: "Atualiza uma meta (parcial)",
      requestParams: { path: idParamSchema },
      requestBody: corpo(metaUpdateSchema),
      responses: {
        200: json("Meta atualizada", metaSchema),
        400: REF.invalido,
        404: REF.naoEncontrada,
      },
    },
    delete: {
      tags: ["Metas"],
      summary: "Remove uma meta",
      requestParams: { path: idParamSchema },
      responses: {
        200: json("Meta removida", metaSchema),
        400: REF.invalido,
        404: REF.naoEncontrada,
      },
    },
  },
};

// As rotas de escrita exigem o cabeçalho x-api-key quando API_KEY está
// configurada. Marcamos percorrendo os paths, em vez de repetir `security` e a
// resposta 401 em cada operação — assim uma rota de escrita nova não nasce
// documentada como pública por esquecimento.
const METODOS_DE_ESCRITA = ["post", "put", "patch", "delete"];

for (const operacoes of Object.values(paths)) {
  for (const metodo of METODOS_DE_ESCRITA) {
    const operacao = operacoes[metodo];
    if (!operacao) continue;
    operacao.security = [{ ApiKeyAuth: [] }];
    operacao.responses[401] = REF.naoAutorizado;
  }
}

export const swaggerSpec = createDocument({
  openapi: "3.1.0",
  info: {
    title: "API de Vendas",
    version: "1.0.0",
    description: `CRUD de vendas mensais com filtro, ordenação, paginação e agregação por mês/ano. Consumida pelo dashboard em React.

Os recursos vivem sob \`${PREFIXO_API}\`; \`/health\` e \`/docs\` ficam na raiz por não serem recursos de negócio.`,
  },
  servers: [{ url: `http://localhost:${PORT}`, description: "Servidor local" }],
  tags: [
    { name: "Vendas", description: "Operações sobre as vendas mensais" },
    { name: "Metas", description: "Metas de vendas por período (anual ou mensal)" },
    { name: "Sistema", description: "Verificação de disponibilidade" },
  ],
  components: {
    securitySchemes: {
      ApiKeyAuth: {
        type: "apiKey",
        in: "header",
        name: "x-api-key",
        description:
          "Chave exigida nas rotas de escrita (POST/PUT/DELETE) quando API_KEY está configurada no servidor — obrigatório em produção.",
      },
    },
    responses: {
      NaoEncontrada: json("Recurso não encontrado", erroSchema),
      Invalido: json("Requisição inválida (validação ou id malformado)", erroSchema),
      NaoAutorizado: json(
        "Chave de API ausente ou inválida (cabeçalho x-api-key)",
        erroSchema
      ),
    },
  },
  paths,
});

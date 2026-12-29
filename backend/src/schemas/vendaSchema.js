import { z } from "zod";
import { LIMITES_VENDA } from "../config/regras.js";
import {
  ANO_EXEMPLO,
  anoEntrada,
  anoFiltro,
  dataHora,
  inteiro,
  objectId,
  valorEntrada,
} from "./comuns.js";

const { mes, valor } = LIMITES_VENDA;

/**
 * Schemas de validação (Zod) das vendas. Os limites vêm de config/regras.js,
 * a mesma fonte usada pelo model — sem números duplicados entre as camadas.
 *
 * Estes schemas são também a fonte da documentação OpenAPI: config/swagger.js
 * os converte com zod-openapi, então descrições e exemplos ficam em `.meta()`
 * ao lado das regras que descrevem. Mudar uma regra aqui muda a doc junto.
 *
 * Nota: a mensagem de erro de TIPO vai na chave `error` do construtor
 * (`z.number({ error: … })`). O antigo `invalid_type_error` foi removido no
 * Zod 4 e era ignorado em silêncio, fazendo a API responder em inglês.
 * As mensagens em português dos demais erros vêm do locale configurado em
 * config/env.js.
 */

// ===== Entrada (corpo das escritas) =====

export const vendaCreateSchema = z
  .object({
    mes: z
      .number({ error: "O mês deve ser um número." })
      .int("O mês deve ser inteiro.")
      .min(mes.min, "O mês deve ser entre 1 e 12.")
      .max(mes.max, "O mês deve ser entre 1 e 12.")
      .meta({ example: 3 }),
    ano: anoEntrada().optional().meta({
      description:
        "Aceita até o ano seguinte ao atual. Quando omitido, assume o ano atual.",
      example: ANO_EXEMPLO,
    }),
    valorVendido: valorEntrada({
      tipo: "O valor vendido deve ser um número.",
      negativo: "O valor vendido não pode ser negativo.",
    }).meta({ example: 1500.5 }),
  })
  .meta({ id: "VendaInput", description: "Dados para criar uma venda." });

// No update, todos os campos são opcionais (permite atualização parcial)
export const vendaUpdateSchema = vendaCreateSchema.partial().meta({
  id: "VendaUpdateInput",
  description: "Atualização parcial: envie apenas os campos que mudaram.",
});

// ===== Query params (validação de entrada nas rotas de leitura) =====

const CAMPOS_ORDENAVEIS = ["ano", "mes", "valorVendido", "createdAt", "updatedAt"];

// Mês usado como filtro; `nome` abre a mensagem de erro.
const mesFiltro = (nome) =>
  z.coerce
    .number({ error: `${nome} deve ser um número.` })
    .int(`${nome} deve ser um número inteiro.`)
    .min(mes.min, `${nome} deve ser entre 1 e 12.`)
    .max(mes.max, `${nome} deve ser entre 1 e 12.`);

// Limite da faixa de valor da listagem.
const valorFiltro = (description, example) =>
  z.coerce
    .number({ error: "O valor do filtro deve ser um número." })
    .min(valor.min, "O valor do filtro não pode ser negativo.")
    .optional()
    .meta({ description, example });

export const listarQuerySchema = z.object({
  ano: anoFiltro("Filtra por ano.").optional(),
  mes: mesFiltro("O mês")
    .optional()
    .meta({ description: "Filtra por mês (1 a 12).", example: 3 }),
  valorMin: valorFiltro("Valor vendido mínimo, inclusive.", 1000),
  valorMax: valorFiltro("Valor vendido máximo, inclusive.", 5000),
  sort: z
    .enum(CAMPOS_ORDENAVEIS)
    .optional()
    .meta({ description: "Campo de ordenação (padrão: ano)." }),
  order: z
    .enum(["asc", "desc"])
    .optional()
    .meta({ description: "Direção da ordenação (padrão: asc)." }),
  page: z.coerce
    .number({ error: "A página deve ser um número." })
    .int("A página deve ser um número inteiro.")
    .min(1, "A página deve ser maior ou igual a 1.")
    .optional()
    .meta({
      description: "Página desejada (padrão: 1).",
      example: 1,
      // Sem máximo declarado, o conversor anotaria o limite de inteiro seguro
      // do JS como se fosse regra de negócio (ver `inteiro` em comuns.js).
      override: { maximum: undefined },
    }),
  limit: z.coerce
    .number({ error: "O limite deve ser um número." })
    .int("O limite deve ser um número inteiro.")
    .min(1, "O limite deve ser entre 1 e 100.")
    .max(100, "O limite deve ser entre 1 e 100.")
    .optional()
    .meta({ description: "Registros por página (padrão: 50).", example: 50 }),
}).refine(
  (q) => q.valorMin == null || q.valorMax == null || q.valorMin <= q.valorMax,
  {
    path: ["valorMin"],
    message: "O valor mínimo não pode ser maior que o valor máximo.",
  }
);

/**
 * Filtro do resumo agregado: ano e recorte de meses. `de`/`ate` permitem que
 * o cliente peça só o intervalo que vai exibir, em vez de baixar o ano
 * inteiro (ou todos os anos) e descartar o resto no navegador.
 */
export const resumoQuerySchema = z
  .object({
    ano: anoFiltro("Restringe o resumo a um ano.").optional(),
    de: mesFiltro("O mês inicial")
      .optional()
      .meta({ description: "Primeiro mês do recorte (1 a 12).", example: 1 }),
    ate: mesFiltro("O mês final")
      .optional()
      .meta({ description: "Último mês do recorte (1 a 12).", example: 6 }),
  })
  .refine((q) => q.de == null || q.ate == null || q.de <= q.ate, {
    path: ["de"],
    message: "O mês inicial não pode ser maior que o mês final.",
  });

// Lista de anos separada por vírgula (ex.: "2022,2023,2024") → number[].
// Rejeita entradas não numéricas para não silenciar erros do cliente.
const anosCsvSchema = z
  .string()
  .transform((valor, ctx) => {
    const partes = valor
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const numeros = partes.map(Number);
    if (numeros.length === 0 || numeros.some((n) => !Number.isInteger(n))) {
      ctx.addIssue({
        code: "custom",
        message: "anos deve ser uma lista de anos separados por vírgula.",
      });
      return z.NEVER;
    }
    return numeros;
  })
  .meta({
    // A conversão vira number[]; na query, porém, o cliente manda uma string.
    override: { type: "string" },
    description:
      "Anos a comparar, separados por vírgula. Acima de 10, ficam os mais recentes.",
    example: `${ANO_EXEMPLO - 1},${ANO_EXEMPLO}`,
  });

// /comparativo aceita:
// - ?ano=   ano de referência único (opcional; assume o ano atual);
// - ?anos=  lista de anos a comparar (opcional; tem precedência sobre `ano`).
export const comparativoQuerySchema = z.object({
  ano: anoFiltro("Ano de referência (padrão: ano atual).").optional(),
  anos: anosCsvSchema.optional(),
});

/**
 * Exclusão em lote (DELETE /vendas/lote). Existe para a seleção múltipla da
 * tela de gestão não virar uma requisição por linha — o que, com o limitador
 * de escrita, bloquearia o usuário depois de 30 exclusões.
 */
export const excluirLoteSchema = z.object({
  ids: z
    .array(
      z
        .string()
        .regex(/^[a-f\d]{24}$/i, "ID inválido.")
        .meta({ example: "64b7f0f0f0f0f0f0f0f0f0f0" })
    )
    .min(1, "Informe ao menos um registro para excluir.")
    .max(100, "O lote aceita no máximo 100 registros.")
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Há ids repetidos no lote.",
    })
    .meta({ description: "Ids das vendas a remover, sem repetição." }),
}).meta({
  id: "VendasLoteExclusaoInput",
  description: "Registros a excluir de uma vez.",
});

export const exclusaoLoteResultadoSchema = z
  .object({
    removidas: inteiro({
      description: "Quantos registros foram efetivamente removidos.",
      example: 3,
    }),
  })
  .meta({ id: "ExclusaoLoteResultado" });

// ===== Saída (respostas) =====

export const vendaSchema = z
  .object({
    _id: objectId(),
    mes: z.int().min(mes.min).max(mes.max).meta({ example: 3 }),
    ano: inteiro({ example: ANO_EXEMPLO }),
    valorVendido: z.number().min(valor.min).meta({ example: 1500.5 }),
    createdAt: dataHora(),
    updatedAt: dataHora(),
  })
  .meta({ id: "Venda", description: "Uma venda mensal." });

export const paginacaoSchema = z
  .object({
    total: inteiro({ description: "Total de registros no filtro.", example: 42 }),
    pagina: inteiro({ example: 1 }),
    limite: inteiro({ example: 50 }),
    totalPaginas: inteiro({ example: 1 }),
    temAnterior: z.boolean().meta({ example: false }),
    temProxima: z.boolean().meta({ example: false }),
  })
  .meta({
    id: "Paginacao",
    description:
      "Metadados de paginação. Sempre presentes: sem page/limit, a resposta traz a primeira página com o limite padrão (50).",
  });

export const vendasPaginadasSchema = z
  .object({
    dados: z.array(vendaSchema),
    paginacao: paginacaoSchema,
    valorTotal: z.number().meta({
      description: "Soma de todos os registros do filtro, e não só os da página.",
      example: 63001.5,
    }),
    valorMedio: z.number().meta({
      description: "Média por registro do filtro; 0 quando não há registros.",
      example: 1500.04,
    }),
    totaisPorAno: z
      .array(
        z.object({
          ano: inteiro({ example: ANO_EXEMPLO }).nullable(),
          total: z.number().meta({ example: 63001.5 }),
          quantidade: inteiro({ example: 42 }),
        })
      )
      .meta({
        description: "Subtotal de cada ano do filtro, em ordem crescente de ano.",
      }),
  })
  .meta({ id: "VendasPaginadas" });

export const resumoItemSchema = z
  .object({
    ano: inteiro({ example: ANO_EXEMPLO }).nullable(),
    mes: z.int().min(mes.min).max(mes.max).meta({ example: 3 }),
    total: z.number().meta({ description: "Soma do mês.", example: 4200.75 }),
    quantidade: inteiro({
      description: "Quantos lançamentos compõem o total.",
      example: 4,
    }),
  })
  .meta({ id: "ResumoItem" });

export const periodoAnoSchema = z
  .object({
    ano: inteiro({ example: ANO_EXEMPLO }).nullable(),
    meses: z
      .array(z.int().min(mes.min).max(mes.max))
      .meta({ description: "Meses com lançamento, em ordem.", example: [1, 2, 3] }),
  })
  .meta({
    id: "PeriodoAno",
    description: "Um ano com vendas e os meses que têm lançamento.",
  });

export const comparativoSerieSchema = z
  .object({
    ano: inteiro({ example: ANO_EXEMPLO }),
    valores: z.array(z.number()).meta({
      description:
        "12 totais mensais (índice 0 = Janeiro; meses sem venda vêm com 0).",
      example: [4200, 3800, 5100, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    }),
    total: z.number().meta({ example: 50400 }),
    variacao: z.number().nullable().meta({
      description:
        "Variação percentual YoY vs. os mesmos meses do ano imediatamente anterior (ver mesFinalComparado); null quando não há base de comparação.",
      example: 10.53,
    }),
    mesFinalComparado: z.int().min(0).max(mes.max).meta({
      description:
        "Último mês considerado na variação: 12 em anos encerrados; no ano corrente, o último mês com lançamento (0 = nenhum).",
      example: 12,
    }),
  })
  .meta({ id: "ComparativoSerie" });

export const comparativoSchema = z
  .object({
    anos: z.array(inteiro()).meta({
      description: "Anos comparados (deduplicados e ordenados).",
      example: [ANO_EXEMPLO - 1, ANO_EXEMPLO],
    }),
    series: z
      .array(comparativoSerieSchema)
      .meta({ description: "Uma série por ano selecionado." }),
  })
  .meta({ id: "Comparativo" });

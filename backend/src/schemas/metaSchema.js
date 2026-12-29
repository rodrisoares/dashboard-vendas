import { z } from "zod";
import { ANO_PADRAO, LIMITES_VENDA } from "../config/regras.js";
import { anoFiltro, dataHora, inteiro, objectId } from "./comuns.js";

// A meta reaproveita os limites de ano/mês/valor da venda.
const { mes, ano, valor } = LIMITES_VENDA;

/**
 * Schemas de validação (Zod) da meta. `mes` é opcional (null → meta anual);
 * quando informado, precisa ser 1..12. `valor` é obrigatório e não-negativo.
 *
 * Como nos schemas de venda, descrições e exemplos ficam em `.meta()`: estes
 * schemas alimentam também a documentação OpenAPI (ver config/swagger.js).
 */
export const metaCreateSchema = z.object({
  ano: z
    .number({ error: "O ano deve ser um número." })
    .int("O ano deve ser inteiro.")
    .min(ano.min, `O ano deve ser maior ou igual a ${ano.min}.`)
    .max(ano.max, `O ano deve ser menor ou igual a ${ano.max}.`)
    .optional()
    .meta({
      description: "Opcional. Quando omitido, assume o ano atual.",
      example: ANO_PADRAO,
    }),
  mes: z
    .number({ error: "O mês deve ser um número." })
    .int("O mês deve ser inteiro.")
    .min(mes.min, "O mês deve ser entre 1 e 12.")
    .max(mes.max, "O mês deve ser entre 1 e 12.")
    .nullable()
    .optional()
    .meta({ description: "Omitido ou null = meta anual; 1..12 = meta do mês." }),
  valor: z
    .number({ error: "O valor da meta deve ser um número." })
    .min(valor.min, "O valor da meta não pode ser negativo.")
    .meta({ example: 120000 }),
}).meta({ id: "MetaInput", description: "Dados para criar uma meta." });

// No update, todos os campos são opcionais (atualização parcial).
export const metaUpdateSchema = metaCreateSchema.partial().meta({
  id: "MetaUpdateInput",
  description: "Atualização parcial: envie apenas os campos que mudaram.",
});

// Filtro de listagem: por ano (opcional).
export const listarMetasQuerySchema = z.object({
  ano: anoFiltro("Filtra as metas por ano.").optional(),
});

/**
 * Lote de metas mensais de um ano (PUT /metas/lote). Cada item traz o mês e o
 * valor; `valor` nulo (ou zero) remove a meta daquele mês. Existe para o
 * editor de metas mensais salvar os 12 meses numa única requisição, em vez de
 * uma por mês — que além de lento estourava o rate limit de escrita.
 */
export const metasLoteSchema = z.object({
  ano: z
    .number({ error: "O ano deve ser um número." })
    .int("O ano deve ser inteiro.")
    .min(ano.min, `O ano deve ser maior ou igual a ${ano.min}.`)
    .max(ano.max, `O ano deve ser menor ou igual a ${ano.max}.`)
    .meta({ example: ANO_PADRAO }),
  metas: z
    .array(
      z.object({
        mes: z
          .number({ error: "O mês deve ser um número." })
          .int("O mês deve ser inteiro.")
          .min(mes.min, "O mês deve ser entre 1 e 12.")
          .max(mes.max, "O mês deve ser entre 1 e 12.")
          .meta({ example: 3 }),
        valor: z
          .number({ error: "O valor da meta deve ser um número." })
          .min(valor.min, "O valor da meta não pode ser negativo.")
          .nullable()
          .meta({
            description: "null ou 0 remove a meta daquele mês.",
            example: 15000,
          }),
      })
    )
    .min(1, "Informe ao menos uma meta.")
    .max(12, "O lote aceita no máximo 12 metas (uma por mês).")
    .superRefine((metas, ctx) => {
      // Dois itens para o mesmo mês tornariam o resultado dependente da ordem
      // de aplicação — rejeitamos em vez de escolher um vencedor arbitrário.
      const meses = new Set();
      for (const meta of metas) {
        if (meses.has(meta.mes)) {
          ctx.addIssue({
            code: "custom",
            message: `Mês repetido no lote: ${meta.mes}.`,
          });
          return;
        }
        meses.add(meta.mes);
      }
    })
    .meta({
      description:
        "Uma entrada por mês, sem repetir mês. Envie só os meses que mudaram.",
    }),
}).meta({
  id: "MetasLoteInput",
  description: "Lote de metas mensais de um ano.",
});

// ===== Saída (respostas) =====

export const metaSchema = z
  .object({
    _id: objectId(),
    ano: inteiro({ example: ANO_PADRAO }),
    mes: z
      .int()
      .min(mes.min)
      .max(mes.max)
      .nullable()
      .meta({ description: "null = meta anual; 1..12 = meta mensal." }),
    valor: z.number().min(valor.min).meta({ example: 120000 }),
    createdAt: dataHora(),
    updatedAt: dataHora(),
  })
  .meta({ id: "Meta", description: "Meta de vendas de um período." });

export const metasLoteResultadoSchema = z
  .object({
    ano: inteiro({ example: ANO_PADRAO }),
    criadas: inteiro({ example: 8 }),
    atualizadas: inteiro({ example: 3 }),
    removidas: inteiro({ example: 1 }),
  })
  .meta({
    id: "MetasLoteResultado",
    description: "Quantas metas o lote criou, atualizou e removeu.",
  });

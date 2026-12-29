import { z } from "zod";
import { temAteDuasCasas } from "../config/dinheiro.js";
import {
  LIMITES_VENDA,
  MENSAGENS,
  anoAtual,
  anoMaximo,
} from "../config/regras.js";

/**
 * Peças compartilhadas pelos schemas de vendas e metas. Como a documentação
 * OpenAPI passou a ser gerada a partir destes mesmos schemas (ver
 * config/swagger.js), tudo que é metadado de documentação — exemplos,
 * descrições — vive aqui junto da validação, e não num arquivo paralelo que
 * pode divergir.
 */

/** ObjectId do Mongo, como string. */
export const objectId = () =>
  z.string().meta({
    description: "Identificador do documento (ObjectId do MongoDB).",
    example: "64b7f0f0f0f0f0f0f0f0f0f0",
  });

/**
 * Data/hora ISO. `z.iso.datetime()` valida direito, mas leva junto para a
 * documentação um `pattern` de várias centenas de caracteres; o `format:
 * date-time` já comunica tudo que o leitor precisa.
 */
export const dataHora = () =>
  z.iso.datetime().meta({ override: { pattern: undefined } });

/**
 * Inteiro sem limite de negócio.
 *
 * Um inteiro sem min/max explícitos faz o conversor anotar na documentação os
 * limites de inteiro seguro do JavaScript (±9.007.199.254.740.991) — números
 * que não representam nenhuma regra e só poluem a leitura. O `override` os
 * remove. Campos que TÊM limite real (mês 1..12, por exemplo) continuam
 * usando `.min()/.max()` normalmente, e aí os limites são informação útil.
 */
export const inteiro = (meta = {}) =>
  z.int().meta({ ...meta, override: { minimum: undefined, maximum: undefined } });

/** Ano dos exemplos da documentação, que é gerada uma vez, na subida. */
export const ANO_EXEMPLO = anoAtual();

/**
 * Ano de cadastro. O máximo é conferido a cada validação (ver config/regras.js),
 * por isso entra como `refine` e na descrição, e não como `max` fixo.
 */
export const anoEntrada = () =>
  z
    .number({ error: "O ano deve ser um número." })
    .int("O ano deve ser inteiro.")
    .min(LIMITES_VENDA.ano.min, MENSAGENS.anoMin)
    .refine((ano) => ano <= anoMaximo(), { error: () => MENSAGENS.anoMax() })
    .meta({
      description: "Aceita até o ano seguinte ao atual.",
      example: ANO_EXEMPLO,
      override: { maximum: undefined },
    });

/** Valor em reais: não negativo e com até duas casas decimais. */
export const valorEntrada = ({ tipo, negativo }) =>
  z
    .number({ error: tipo })
    .min(LIMITES_VENDA.valor.min, negativo)
    .max(LIMITES_VENDA.valor.max, MENSAGENS.valorMax)
    .refine(temAteDuasCasas, MENSAGENS.valorCasas);

/**
 * Ano usado como FILTRO (não como dado de entrada): propositalmente sem
 * limites — pedir um ano fora do intervalo aceito para cadastro apenas
 * devolve lista vazia, não é erro do cliente.
 */
export const anoFiltro = (description) =>
  z.coerce
    .number({ error: "O ano deve ser um número." })
    .int("O ano deve ser inteiro.")
    .meta({
      description,
      example: ANO_EXEMPLO,
      override: { minimum: undefined, maximum: undefined },
    });

/** Corpo de erro — formato único de toda a API (ver middlewares/errorHandler). */
export const erroSchema = z
  .object({
    error: z.string().meta({
      description: "Mensagem pronta para exibição.",
      example: "valorVendido: O valor vendido não pode ser negativo.",
    }),
    codigo: z.string().meta({
      description:
        "Identificador estável: VALIDACAO, REQUISICAO_INVALIDA, ID_INVALIDO, JSON_INVALIDO, NAO_AUTORIZADO, ACESSO_NEGADO, NAO_ENCONTRADO, ROTA_NAO_ENCONTRADA, DUPLICADO, CONFLITO, CORPO_GRANDE_DEMAIS, FORMATO_NAO_SUPORTADO, LIMITE_EXCEDIDO ou ERRO_INTERNO.",
      example: "VALIDACAO",
    }),
    campos: z
      .array(
        z.object({
          campo: z.string().meta({
            description: "Caminho do campo; em listas, com o índice (metas.0.valor).",
            example: "valorVendido",
          }),
          mensagem: z
            .string()
            .meta({ example: "O valor vendido não pode ser negativo." }),
        })
      )
      .optional()
      .meta({ description: "Presente quando o erro aponta campos." }),
  })
  .meta({
    id: "Erro",
    description: "Formato de erro devolvido por toda a API.",
  });

/** Parâmetro de rota `:id`, para a documentação das rotas /{id}. */
export const idParamSchema = z.object({
  id: objectId().meta({ description: "ObjectId do recurso." }),
});

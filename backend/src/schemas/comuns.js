import { z } from "zod";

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

/**
 * Ano usado como FILTRO (não como dado de entrada): propositalmente sem
 * limites — pedir um ano fora do intervalo aceito para cadastro apenas
 * devolve lista vazia, não é erro do cliente.
 */
export const anoFiltro = (description) =>
  z.coerce.number().int().meta({
    description,
    example: new Date().getFullYear(),
    override: { minimum: undefined, maximum: undefined },
  });

/** Corpo de erro — formato único de toda a API (ver middlewares/errorHandler). */
export const erroSchema = z
  .object({
    error: z.string().meta({ example: "Venda não encontrada." }),
  })
  .meta({
    id: "Erro",
    description: "Formato de erro devolvido por toda a API.",
  });

/** Parâmetro de rota `:id`, para a documentação das rotas /{id}. */
export const idParamSchema = z.object({
  id: objectId().meta({ description: "ObjectId do recurso." }),
});

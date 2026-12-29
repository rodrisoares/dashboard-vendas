import mongoose from "mongoose";
import { AppError } from "../errors/AppError.js";

/**
 * Middleware genérico de validação com Zod. Valida `req[alvo]` (body, query
 * ou params) contra o schema. Em caso de erro, encaminha um AppError 400 com
 * as mensagens e os campos para o error handler central.
 *
 * Só o `body` é reatribuído com os dados já coeridos — `req.query`/`req.params`
 * são somente-leitura no Express 5, então ali apenas validamos (rejeitamos).
 */
export const validar = (schema, alvo = "body") => (req, res, next) => {
  const resultado = schema.safeParse(req[alvo]);

  if (!resultado.success) {
    const problemas = resultado.error.issues.map((issue) => ({
      campo: issue.path.join("."), // ex.: "valorVendido", "metas.0.valor"
      mensagem: issue.message,
    }));
    const mensagem = problemas
      .map(({ campo, mensagem }) => (campo ? `${campo}: ${mensagem}` : mensagem))
      .join("; ");
    return next(
      new AppError(mensagem, 400, {
        codigo: "VALIDACAO",
        campos: problemas.filter((p) => p.campo),
      })
    );
  }

  if (alvo === "body") req.body = resultado.data;
  next();
};

/** Valida se `:id` é um ObjectId válido antes de tocar no banco. */
export const validarId = (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new AppError("ID inválido.", 400, { codigo: "ID_INVALIDO" }));
  }
  next();
};

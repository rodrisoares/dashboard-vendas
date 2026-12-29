import mongoose from "mongoose";
import { AppError } from "../errors/AppError.js";

/**
 * Middleware genérico de validação com Zod. Valida `req[alvo]` (body, query
 * ou params) contra o schema. Em caso de erro, encaminha um AppError 400 com
 * as mensagens para o error handler central.
 *
 * Só o `body` é reatribuído com os dados já coeridos — `req.query`/`req.params`
 * são somente-leitura no Express 5, então ali apenas validamos (rejeitamos).
 */
export const validar = (schema, alvo = "body") => (req, res, next) => {
  const resultado = schema.safeParse(req[alvo]);

  if (!resultado.success) {
    const mensagem = resultado.error.issues
      .map((issue) => {
        const campo = issue.path.join(".");
        return campo ? `${campo}: ${issue.message}` : issue.message;
      })
      .join("; ");
    return next(new AppError(mensagem, 400));
  }

  if (alvo === "body") req.body = resultado.data;
  next();
};

/** Valida se `:id` é um ObjectId válido antes de tocar no banco. */
export const validarId = (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new AppError("ID inválido.", 400));
  }
  next();
};

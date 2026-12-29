import { AppError } from "../errors/AppError.js";
import { logger } from "../config/logger.js";

/**
 * Middleware de erro centralizado. Traduz AppError e erros comuns do Mongoose
 * em status HTTP adequados, com resposta sempre no formato { error }. Deve ser
 * o ÚLTIMO middleware registrado (4 args).
 */
// eslint-disable-next-line no-unused-vars
export const errorHandler = (error, req, res, next) => {
  // Erros de aplicação (ex.: NotFoundError, validação) já trazem o status
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({ error: error.message });
  }

  // Validação de schema do Mongoose (rede de segurança; ex.: seed)
  if (error.name === "ValidationError") {
    return res.status(400).json({ error: error.message });
  }

  // ID em formato inválido que tenha escapado da validação de rota
  if (error.name === "CastError") {
    return res.status(400).json({ error: "ID inválido." });
  }

  // Violação de índice único do Mongo (ex.: meta duplicada para o mesmo período)
  if (error.code === 11000) {
    return res.status(409).json({ error: "Registro já existente para este período." });
  }

  // Qualquer outro erro não previsto. Loga pelo `req.log` do pino-http, que
  // já vem com o id de correlação anexado — assim a linha de erro pode ser
  // ligada ao x-request-id que o cliente recebeu na resposta.
  (req.log ?? logger).error({ err: error }, "Erro não tratado");
  res.status(500).json({ error: "Erro interno do servidor." });
};

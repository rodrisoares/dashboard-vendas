import { AppError, corpoDeErro } from "../errors/AppError.js";
import { logger } from "../config/logger.js";

/**
 * Middleware de erro centralizado. Traduz AppError e erros comuns do Mongoose
 * em status HTTP adequados, com resposta sempre no formato de `corpoDeErro`. Deve
 * ser o ÚLTIMO middleware registrado (4 args).
 */
// eslint-disable-next-line no-unused-vars
export const errorHandler = (error, req, res, next) => {
  const responder = (status, mensagem, extras) =>
    res.status(status).json(corpoDeErro({ status, mensagem, ...extras }));

  // Erros de aplicação (ex.: NotFoundError, validação) já trazem o status
  if (error instanceof AppError) {
    const { codigo, campos } = error;
    return responder(error.statusCode, error.message, { codigo, campos });
  }

  // Validação de schema do Mongoose (rede de segurança; ex.: seed)
  if (error.name === "ValidationError") {
    const campos = Object.values(error.errors ?? {}).map((e) => ({
      campo: e.path,
      mensagem: e.message,
    }));
    return responder(400, error.message, { codigo: "VALIDACAO", campos });
  }

  // ID em formato inválido que tenha escapado da validação de rota
  if (error.name === "CastError") {
    return responder(400, "ID inválido.", { codigo: "ID_INVALIDO" });
  }

  // Corpo que o express.json não conseguiu ler: é erro do cliente, não 500.
  if (error.type === "entity.parse.failed") {
    return responder(400, "O corpo da requisição não é um JSON válido.", {
      codigo: "JSON_INVALIDO",
    });
  }
  if (error.type === "entity.too.large") {
    return responder(413, "O corpo da requisição é grande demais.");
  }

  // Demais recusas do Express (URL malformada, charset ou compressão que ele não
  // lê): também são erro do cliente.
  if (error.status >= 400 && error.status < 500) {
    const mensagem =
      error.status === 415
        ? "Formato do corpo não suportado. Envie JSON em UTF-8."
        : "Requisição inválida.";
    return responder(error.status, mensagem);
  }

  // Violação de índice único do Mongo (ex.: meta duplicada para o mesmo período)
  if (error.code === 11000) {
    const mensagem = "Registro já existente para este período.";
    const campos = Object.keys(error.keyPattern ?? {}).map((campo) => ({
      campo,
      mensagem,
    }));
    return responder(409, mensagem, { codigo: "DUPLICADO", campos });
  }

  // Qualquer outro erro não previsto. Loga pelo `req.log` do pino-http, que
  // já vem com o id de correlação anexado — assim a linha de erro pode ser
  // ligada ao x-request-id que o cliente recebeu na resposta.
  (req.log ?? logger).error({ err: error }, "Erro não tratado");
  responder(500, "Erro interno do servidor.");
};

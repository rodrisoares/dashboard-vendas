import { randomUUID } from "node:crypto";

// Tamanho máximo aceito de um id vindo de fora, para um cliente não conseguir
// injetar um cabeçalho gigante (ou multilinha) na trilha de logs.
const LIMITE = 64;
const FORMATO_SEGURO = /^[A-Za-z0-9._-]+$/;

/**
 * Dá a cada requisição um id de correlação, exposto em `req.id`, registrado
 * em todas as linhas de log daquela requisição (via pino-http) e devolvido no
 * cabeçalho `x-request-id`.
 *
 * Reaproveita o id que já venha do cliente ou de um proxy/gateway — assim uma
 * requisição mantém o mesmo identificador ao atravessar vários serviços. O
 * valor externo é validado antes de entrar no log: cabeçalho é entrada do
 * usuário como qualquer outra.
 */
export const correlationId = (req, res, next) => {
  const recebido = req.get("x-request-id");
  const valido =
    typeof recebido === "string" &&
    recebido.length > 0 &&
    recebido.length <= LIMITE &&
    FORMATO_SEGURO.test(recebido);

  req.id = valido ? recebido : randomUUID();
  res.set("x-request-id", req.id);
  next();
};

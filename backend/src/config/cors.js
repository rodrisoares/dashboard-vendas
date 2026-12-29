import { env } from "./env.js";
import { AppError } from "../errors/AppError.js";

/**
 * Política de CORS. Em produção, só as origens listadas em CORS_ORIGIN podem
 * chamar a API (a variável é obrigatória lá — ver config/env.js). Em
 * desenvolvimento, sem lista configurada, libera qualquer origem para não
 * atrapalhar o Vite, que troca de porta quando a 5173 está ocupada.
 *
 * Requisições sem cabeçalho `Origin` (curl, Postman, healthcheck do
 * orquestrador, same-origin) passam sempre: CORS é uma proteção do navegador
 * contra sites de terceiros, não um substituto de autenticação — quem cuida
 * da escrita é o middleware de API key.
 */
export const corsOptions = {
  origin(origem, callback) {
    if (!origem) return callback(null, true);
    if (env.CORS_ORIGIN.length === 0) return callback(null, true);
    if (env.CORS_ORIGIN.includes(origem)) return callback(null, true);
    callback(new AppError(`Origem não autorizada pelo CORS: ${origem}`, 403));
  },
};

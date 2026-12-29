import { timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";
import { AppError } from "../errors/AppError.js";

/** Comparação em tempo constante (não vaza o tamanho do prefixo correto). */
const chavesIguais = (recebida, esperada) => {
  const a = Buffer.from(recebida);
  const b = Buffer.from(esperada);
  return a.length === b.length && timingSafeEqual(a, b);
};

/**
 * Exige o cabeçalho `x-api-key` nas rotas de escrita (POST/PUT/DELETE).
 * Sem essa trava, qualquer página aberta no navegador do usuário poderia
 * disparar um DELETE na API — o CORS não protege contra isso (a requisição
 * chega ao servidor de qualquer forma; o navegador só esconde a *resposta*).
 *
 * Quando API_KEY não está configurada, o middleware é transparente: é o caso
 * de desenvolvimento e dos testes. Em produção a variável é obrigatória
 * (ver config/env.js), então a proteção não pode ser esquecida por descuido.
 */
export const exigirApiKey = (req, res, next) => {
  if (!env.API_KEY) return next();

  const recebida = req.get("x-api-key");
  if (!recebida || !chavesIguais(recebida, env.API_KEY)) {
    return next(
      new AppError("Chave de API ausente ou inválida (cabeçalho x-api-key).", 401)
    );
  }
  next();
};

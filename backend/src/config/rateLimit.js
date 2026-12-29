// Rate limiting com limites distintos por tipo de operação. Cada balde é
// dimensionado pelo custo e pela frequência esperada da operação, em vez de
// um teto único para tudo:
//
//   leitura  — o dashboard faz várias por carga, mais o auto-refresh (até cinco
//              a cada 15s por aba, 300 por janela);
//   escrita  — POST/PUT/DELETE unitários; comporta a digitação de um histórico;
//   lote     — poucas requisições, cada uma valendo por até 12 escritas.
//
// Nos testes os limitadores viram no-ops, para não interferir na execução
// repetida das requisições.
import rateLimit from "express-rate-limit";
import { corpoDeErro } from "../errors/AppError.js";
import { env } from "./env.js";

const JANELA_MS = 15 * 60 * 1000; // 15 minutos

const semLimite = (req, res, next) => next();

// Cada chamada cria uma instância com armazenamento próprio, então os baldes
// são independentes: estourar as escritas unitárias não bloqueia os lotes.
const criarLimiter = (max, message) =>
  env.NODE_ENV === "test"
    ? semLimite
    : rateLimit({
        windowMs: JANELA_MS,
        max,
        standardHeaders: true,
        legacyHeaders: false,
        message: corpoDeErro({ status: 429, mensagem: message }),
      });

// Leitura (GET): teto alto para não estrangular a UI.
export const leituraLimiter = criarLimiter(
  1000,
  "Muitas requisições. Tente novamente mais tarde."
);

// Escrita unitária (POST/PUT/DELETE de um registro): 300 equivalem a 25 anos de
// lançamentos mensais, e ainda barram um script descontrolado.
export const escritaLimiter = criarLimiter(
  300,
  "Muitas alterações em pouco tempo. Tente novamente mais tarde."
);

// Escrita em lote (PUT /metas/lote): menos requisições, cada uma mais pesada.
// O teto próprio evita que um lote consuma a cota das escritas unitárias.
export const loteLimiter = criarLimiter(
  20,
  "Muitos envios em lote em pouco tempo. Tente novamente mais tarde."
);

// Rate limiting com limites distintos por tipo de operação. Cada balde é
// dimensionado pelo custo e pela frequência esperada da operação, em vez de
// um teto único para tudo:
//
//   leitura  — o dashboard faz várias por carga, mais o auto-refresh;
//   escrita  — POST/PUT/DELETE unitários, protege contra abuso;
//   lote     — poucas requisições, cada uma valendo por até 12 escritas.
//
// Nos testes os limitadores viram no-ops, para não interferir na execução
// repetida das requisições.
import rateLimit from "express-rate-limit";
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
        message: { error: message },
      });

// Leitura (GET): teto alto para não estrangular a UI.
export const leituraLimiter = criarLimiter(
  300,
  "Muitas requisições. Tente novamente mais tarde."
);

// Escrita unitária (POST/PUT/DELETE de um registro): teto baixo.
export const escritaLimiter = criarLimiter(
  30,
  "Muitas alterações em pouco tempo. Tente novamente mais tarde."
);

// Escrita em lote (PUT /metas/lote): menos requisições, cada uma mais pesada.
// Um teto próprio evita o efeito colateral que existia antes, quando salvar
// as 12 metas mensais consumia 12 das 30 escritas permitidas na janela.
export const loteLimiter = criarLimiter(
  20,
  "Muitos envios em lote em pouco tempo. Tente novamente mais tarde."
);

import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import pinoHttp from "pino-http";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { corsOptions } from "./config/cors.js";
import { PREFIXO_API } from "./config/api.js";
import { correlationId } from "./middlewares/correlationId.js";
import { leituraLimiter } from "./config/rateLimit.js";
import vendaRoutes from "./routes/vendaRoutes.js";
import metaRoutes from "./routes/metaRoutes.js";
import { swaggerSpec } from "./config/swagger.js";
import { sanitizarBody } from "./middlewares/sanitize.js";
import { notFound } from "./middlewares/notFound.js";
import { errorHandler } from "./middlewares/errorHandler.js";

const app = express();

// Quantos proxies reversos há na frente da API. Em plataformas como Render,
// Railway ou atrás de um Nginx, sem isto o Express enxerga sempre o IP do
// proxy: o rate limiter aplicaria um único balde compartilhado por TODOS os
// usuários. Configurável por TRUST_PROXY porque habilitar sem proxy na frente
// é o problema oposto — aí qualquer um forja o IP via X-Forwarded-For.
app.set("trust proxy", env.TRUST_PROXY);

// Identificador de correlação, antes do log: cada requisição ganha um id que
// aparece em todas as linhas de log dela e volta no cabeçalho x-request-id,
// permitindo ligar um erro relatado pelo usuário à trilha no servidor.
app.use(correlationId);

// Log de requisições estruturado. É o PRIMEIRO middleware de log de propósito:
// assim registra tudo, inclusive os acessos a /docs e as respostas 429 do rate
// limiter (que antes eram descartadas antes de chegar ao log).
app.use(
  pinoHttp({
    logger,
    // Reaproveita o id já gerado em vez do contador interno do pino-http,
    // para o valor do log bater com o do cabeçalho devolvido ao cliente.
    genReqId: (req) => req.id,
  })
);

// Documentação Swagger (antes do helmet global: a UI usa scripts/estilos
// inline que a CSP padrão bloquearia; aqui a CSP fica desativada só para /docs).
app.get("/docs.json", (req, res) => res.json(swaggerSpec));
app.use(
  "/docs",
  helmet({ contentSecurityPolicy: false }),
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, { customSiteTitle: "API de Vendas — Docs" })
);

// Segurança e parsing
app.use(helmet()); // Cabeçalhos de segurança (CSP, no-sniff, etc.)
app.use(cors(corsOptions)); // Origens autorizadas (ver config/cors.js)
app.use(express.json({ limit: "10kb" })); // limita o tamanho do corpo
app.use(sanitizarBody); // defesa extra contra NoSQL injection

// Estado da conexão com o Mongo, traduzido para o healthcheck.
const ESTADOS_BANCO = {
  0: "desconectado",
  1: "conectado",
  2: "conectando",
  3: "desconectando",
};

// Healthcheck: reporta 503 quando o banco não está conectado. Um "ok" fixo
// faria um container sem banco passar como saudável e continuar recebendo
// tráfego que só resultaria em erro 500. Fica antes do rate limiter: a sondagem
// do orquestrador não deve gastar a cota de leitura nem receber 429.
app.get("/health", (req, res) => {
  const estado = mongoose.connection.readyState;
  const saudavel = estado === 1;
  res.status(saudavel ? 200 : 503).json({
    status: saudavel ? "ok" : "degradado",
    banco: ESTADOS_BANCO[estado] ?? "desconhecido",
    uptime: Math.round(process.uptime()),
  });
});

// Rate limiting de leitura (teto alto) para as rotas abaixo. As escritas têm um
// limitador mais rígido aplicado por rota (ver routes). Ambos são no-op nos
// testes, para não interferir na execução repetida das requisições.
app.use(leituraLimiter);

// Rotas dos recursos, sob o prefixo versionado (/api/v1)
app.use(`${PREFIXO_API}/vendas`, vendaRoutes);
app.use(`${PREFIXO_API}/metas`, metaRoutes);

// 404 e tratamento de erro (sempre por último, nesta ordem)
app.use(notFound);
app.use(errorHandler);

export default app;

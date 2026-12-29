import pino from "pino";
import { env } from "./env.js";

/**
 * Logger estruturado (pino). Silencioso nos testes, "bonito" (pino-pretty)
 * em desenvolvimento e JSON puro em produção — pronto para agregadores de log.
 */
export const logger = pino({
  level: env.NODE_ENV === "test" ? "silent" : "info",
  transport:
    env.NODE_ENV === "development"
      ? { target: "pino-pretty", options: { colorize: true, translateTime: "SYS:HH:MM:ss" } }
      : undefined,
});

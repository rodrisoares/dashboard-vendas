import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "./logger.js";

// Tentativas de conexão inicial antes de desistir, com espera crescente
// (1s, 2s, 4s, 8s, 16s). Cobre o caso comum de o banco ainda estar subindo
// junto com a API — em docker-compose ou num deploy, o Mongo costuma demorar
// alguns segundos a mais que o processo Node.
const MAX_TENTATIVAS = 5;
const ESPERA_INICIAL_MS = 1000;

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Conecta ao MongoDB usando a URI validada do ambiente, com algumas tentativas
 * espaçadas por backoff exponencial. Registra listeners para erros/quedas de
 * conexão depois de conectado. Só encerra o processo depois de esgotar as
 * tentativas — antes, uma indisponibilidade de um segundo na subida matava a
 * API na hora.
 */
export const connectDB = async () => {
  mongoose.connection.on("error", (err) =>
    logger.error({ err }, "Erro na conexão com o MongoDB")
  );
  mongoose.connection.on("disconnected", () =>
    logger.warn("Desconectado do MongoDB")
  );

  for (let tentativa = 1; tentativa <= MAX_TENTATIVAS; tentativa++) {
    try {
      await mongoose.connect(env.MONGO_URI);
      logger.info("Conectado ao MongoDB");
      return;
    } catch (error) {
      const ultima = tentativa === MAX_TENTATIVAS;
      if (ultima) {
        logger.error(
          { err: error },
          `Falha ao conectar ao MongoDB após ${MAX_TENTATIVAS} tentativas`
        );
        process.exit(1);
      }

      const espera = ESPERA_INICIAL_MS * 2 ** (tentativa - 1);
      logger.warn(
        { err: error },
        `Falha ao conectar ao MongoDB (tentativa ${tentativa}/${MAX_TENTATIVAS}). Nova tentativa em ${espera / 1000}s...`
      );
      await esperar(espera);
    }
  }
};

/** Fecha a conexão (usado no encerramento gracioso). */
export const disconnectDB = () => mongoose.connection.close();

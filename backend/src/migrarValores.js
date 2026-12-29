/**
 * Converte os valores antigos do banco para Decimal128.
 *
 * Uso:
 *   npm run migrar:valores -- --simular   → só mostra quantos registros mudariam
 *   npm run migrar:valores                → converte
 */
import mongoose from "mongoose";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { migrarValores } from "./services/migracaoValores.js";

const simular = process.argv.includes("--simular");

try {
  await mongoose.connect(env.MONGO_URI);
  for (const { colecao, pendentes, convertidos } of await migrarValores({ simular })) {
    logger.info(
      simular
        ? `${colecao}: ${pendentes} registro(s) a converter.`
        : `${colecao}: ${convertidos} registro(s) convertido(s).`
    );
  }
} catch (error) {
  logger.error({ err: error }, "Erro na migração");
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

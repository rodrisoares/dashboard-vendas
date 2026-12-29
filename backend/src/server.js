import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import app from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";

// Conecta ao banco, sobe o servidor e registra o encerramento gracioso.
const iniciar = async () => {
  await connectDB();

  // O Express 5 chama este mesmo callback quando não consegue abrir a porta.
  const server = app.listen(env.PORT, async (erro) => {
    if (erro) {
      const motivo =
        erro.code === "EADDRINUSE"
          ? `A porta ${env.PORT} já está em uso`
          : `Não foi possível abrir a porta ${env.PORT}`;
      logger.fatal({ err: erro }, motivo);
      await disconnectDB();
      process.exit(1);
    }
    logger.info(`Servidor rodando na porta ${env.PORT}`);
    logger.info(`Documentação (Swagger) em http://localhost:${env.PORT}/docs`);
  });

  // Encerramento gracioso: para de aceitar conexões, fecha o banco e sai.
  // `codigo` permite sair com status de erro quando a saída vem de uma falha
  // não tratada, e não de um sinal do sistema.
  let encerrando = false;
  const encerrar = (motivo, codigo = 0) => {
    // Um SIGINT durante o encerramento (ou um segundo erro em cascata) não
    // deve iniciar uma nova rodada de fechamento em cima da que está em curso.
    if (encerrando) return;
    encerrando = true;

    logger.info(`${motivo} — encerrando graciosamente...`);
    server.close(async () => {
      await disconnectDB();
      logger.info("Servidor e conexão com o banco encerrados.");
      process.exit(codigo);
    });
    // Se algo travar o fechamento, força a saída após 10s
    setTimeout(() => {
      logger.error("Encerramento forçado (timeout).");
      process.exit(1);
    }, 10_000).unref();
  };

  ["SIGTERM", "SIGINT"].forEach((sinal) =>
    process.on(sinal, () => encerrar(`${sinal} recebido`))
  );

  // Falhas que escapam de todo o tratamento. O processo fica em estado
  // indefinido depois delas, então a única conduta segura é registrar o erro
  // com a pilha completa e sair — deixando o orquestrador (Docker, PM2, o
  // serviço de deploy) subir uma instância limpa. Sem estes handlers, uma
  // promise rejeitada fora do ciclo do Express derrubava o processo sem
  // nenhuma linha de log explicando o motivo.
  process.on("unhandledRejection", (razao) => {
    logger.fatal({ err: razao }, "Promise rejeitada sem tratamento");
    encerrar("unhandledRejection", 1);
  });

  process.on("uncaughtException", (erro) => {
    logger.fatal({ err: erro }, "Exceção não capturada");
    encerrar("uncaughtException", 1);
  });
};

iniciar();

import { corpoDeErro } from "../errors/AppError.js";

/**
 * Responde 404 para qualquer rota não mapeada.
 * Deve ser registrado depois de todas as rotas.
 */
export const notFound = (req, res) => {
  res.status(404).json(
    corpoDeErro({
      status: 404,
      codigo: "ROTA_NAO_ENCONTRADA",
      mensagem: `Rota não encontrada: ${req.method} ${req.originalUrl}`,
    })
  );
};

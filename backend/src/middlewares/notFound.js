/**
 * Responde 404 para qualquer rota não mapeada.
 * Deve ser registrado depois de todas as rotas.
 */
export const notFound = (req, res) => {
  res.status(404).json({ error: `Rota não encontrada: ${req.method} ${req.originalUrl}` });
};

import * as metaService from "../services/metaService.js";

/**
 * Camada HTTP das metas. Como no vendaController, não precisa de try/catch:
 * o Express 5 encaminha promises rejeitadas ao error handler central.
 */

// GET /metas  (?ano=)
export const listar = async (req, res) => {
  res.json(await metaService.listar(req.query));
};

// GET /metas/:id
export const buscarPorId = async (req, res) => {
  res.json(await metaService.buscarPorId(req.params.id));
};

// POST /metas
export const criar = async (req, res) => {
  const novaMeta = await metaService.criar(req.body);
  res.status(201).json(novaMeta);
};

// PUT /metas/lote — cria/atualiza/remove várias metas mensais de uma vez
export const salvarLote = async (req, res) => {
  res.json(await metaService.salvarLote(req.body));
};

// PUT /metas/:id
export const atualizar = async (req, res) => {
  res.json(await metaService.atualizar(req.params.id, req.body));
};

// DELETE /metas/:id
export const remover = async (req, res) => {
  res.json(await metaService.remover(req.params.id));
};

import * as vendaService from "../services/vendaService.js";

/**
 * Camada HTTP: lê a requisição, chama o service e monta a resposta.
 * Não precisa de try/catch: no Express 5, qualquer promise rejeitada por um
 * handler async é encaminhada automaticamente ao error handler central.
 * O 404 vem de NotFoundError lançado pelo service.
 */

// GET /vendas  (?ano= ?mes= ?sort= ?order= ?page= ?limit=)
export const listar = async (req, res) => {
  // Sempre { dados, paginacao } (paginacao null quando não paginado)
  res.json(await vendaService.listar(req.query));
};

// GET /vendas/resumo  (?ano= ?de= ?ate=) — vendas somadas por mês (agregação)
export const resumo = async (req, res) => {
  res.json(await vendaService.resumoPorMes(req.query));
};

// GET /vendas/periodos — anos com vendas e os meses de cada um
export const periodos = async (req, res) => {
  res.json(await vendaService.periodosDisponiveis());
};

// GET /vendas/comparativo  (?ano=) — YoY: ano vs ano anterior, mês a mês
export const comparativo = async (req, res) => {
  res.json(await vendaService.comparativoAnual(req.query));
};

// GET /vendas/:id
export const buscarPorId = async (req, res) => {
  res.json(await vendaService.buscarPorId(req.params.id));
};

// POST /vendas
export const criar = async (req, res) => {
  const novaVenda = await vendaService.criar(req.body);
  res.status(201).json(novaVenda);
};

// PUT /vendas/:id
export const atualizar = async (req, res) => {
  res.json(await vendaService.atualizar(req.params.id, req.body));
};

// DELETE /vendas/lote — remove vários registros de uma vez
export const removerLote = async (req, res) => {
  res.json(await vendaService.removerLote(req.body.ids));
};

// DELETE /vendas/:id
export const remover = async (req, res) => {
  res.json(await vendaService.remover(req.params.id));
};

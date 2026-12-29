// Cliente HTTP das vendas. As primitivas (request/querystring/comCorpo/ApiError)
// vivem em @/lib/apiClient e são compartilhadas com os demais recursos.
import { ApiError, comCorpo, querystring, request } from "@/lib/apiClient";

// Re-exporta ApiError para quem importava daqui (compatibilidade).
export { ApiError };

// GET /vendas — aceita { page, limit, sort, order, ano, mes, valorMin, valorMax }.
// Devolve { dados, paginacao, valorTotal, valorMedio, totaisPorAno }.
export const listarVendas = (params = {}) =>
  request(`/vendas${querystring(params)}`);

// GET /vendas/resumo — vendas somadas por mês (agregação no servidor).
// `de`/`ate` recortam os meses no servidor, para não trazer o que a tela
// não vai exibir.
export const buscarResumo = ({ ano, de, ate } = {}) =>
  request(`/vendas/resumo${querystring({ ano, de, ate })}`);

// GET /vendas/periodos — anos com vendas e os meses de cada um. Alimenta os
// seletores de período, que o resumo recortado sozinho não teria como montar.
export const buscarPeriodos = () => request("/vendas/periodos");

// GET /vendas/comparativo — uma série por ano (totais mensais + variação YoY),
// cruzamento feito no servidor. Recebe um array de anos.
export const buscarComparativo = (anos = []) =>
  request(`/vendas/comparativo${querystring({ anos: anos.join(",") })}`);

export const criarVenda = (venda) => request("/vendas", comCorpo("POST", venda));

export const atualizarVenda = (id, venda) =>
  request(`/vendas/${id}`, comCorpo("PUT", venda));

export const removerVenda = (id) => request(`/vendas/${id}`, { method: "DELETE" });

// DELETE /vendas/lote — remove vários registros numa requisição só, em vez de
// uma por linha (que esgotaria a cota de escrita numa seleção grande).
export const removerVendasLote = (ids) =>
  request("/vendas/lote", comCorpo("DELETE", { ids }));

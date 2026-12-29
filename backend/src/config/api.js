/**
 * Prefixo das rotas de recurso da API. Versionar desde já permite publicar
 * uma v2 no futuro sem quebrar clientes que apontam para a v1 — mudar isso
 * depois de a API estar em uso custa muito mais caro.
 *
 * Fica fora do prefixo o que não é recurso de negócio e não versiona junto:
 * /health (consumido por orquestradores) e /docs (a própria documentação).
 */
export const PREFIXO_API = "/api/v1";

/** Monta o caminho completo de uma rota: rotaApi("/vendas") → "/api/v1/vendas" */
export const rotaApi = (caminho) => `${PREFIXO_API}${caminho}`;

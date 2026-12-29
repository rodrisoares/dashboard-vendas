// Cliente HTTP das metas (recurso /metas). Usa as primitivas compartilhadas.
import { comCorpo, querystring, request } from "@/lib/apiClient";

// GET /metas — lista metas, opcionalmente filtrando por ano.
export const listarMetas = (ano) =>
  request(`/metas${querystring({ ano })}`);

// POST /metas — cria uma meta. Omitir `mes` cria uma meta anual (mes = null).
export const criarMeta = (meta) => request("/metas", comCorpo("POST", meta));

export const atualizarMeta = (id, meta) =>
  request(`/metas/${id}`, comCorpo("PUT", meta));

/**
 * PUT /metas/lote — salva várias metas mensais de um ano numa requisição só.
 * `metas` é [{ mes, valor }], com `valor` null (ou 0) removendo a meta do mês.
 * O servidor aplica tudo num bulkWrite.
 */
export const salvarMetasLote = (ano, metas) =>
  request("/metas/lote", comCorpo("PUT", { ano, metas }));

export const removerMeta = (id) => request(`/metas/${id}`, { method: "DELETE" });

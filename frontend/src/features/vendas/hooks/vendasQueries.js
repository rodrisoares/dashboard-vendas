// Chaves de cache do React Query para o domínio de vendas. Centralizadas
// para que as mutações consigam invalidar tudo de forma consistente — todas
// descendem de ["vendas"], então invalidar `todas` alcança lista, resumo,
// comparativo e períodos de uma vez.
export const vendasKeys = {
  todas: ["vendas"],
  // O resumo é cacheado por recorte (ano + faixa de meses): trocar de ano ou
  // de período e voltar reaproveita o que já foi buscado.
  resumo: (ano, de, ate) => ["vendas", "resumo", ano ?? null, de ?? null, ate ?? null],
  periodos: ["vendas", "periodos"],
  comparativo: (anos) => ["vendas", "comparativo", anos ?? []],
  lista: (params) => ["vendas", "lista", params],
};

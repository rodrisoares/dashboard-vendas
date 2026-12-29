// Chaves de cache do React Query para o domínio de metas. Centralizadas para
// que as mutações invalidem tudo de forma consistente.
export const metasKeys = {
  todas: ["metas"],
  lista: ["metas", "lista"],
  porAno: (ano) => ["metas", "ano", ano ?? null],
};

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { listarVendas } from "@/features/vendas/api/vendasApi";
import { vendasKeys } from "@/features/vendas/hooks/vendasQueries";

/**
 * Lista paginada/ordenada de vendas (GET /vendas) via React Query.
 * `keepPreviousData` evita "piscar" a tabela ao trocar de página.
 */
export const useVendas = ({
  page = 1,
  limit = 10,
  sort = "ano",
  order = "desc",
  ano,
  mes,
} = {}) => {
  const params = { page, limit, sort, order };
  // Filtros opcionais (drill-down): só entram quando presentes, para não
  // mudar a queryKey/cache das listagens sem filtro.
  if (ano) params.ano = ano;
  if (mes) params.mes = mes;
  const query = useQuery({
    queryKey: vendasKeys.lista(params),
    queryFn: () => listarVendas(params),
    placeholderData: keepPreviousData,
  });

  const resposta = query.data;
  // Com paginação a API devolve { dados, paginacao }; sem, um array
  const vendas = Array.isArray(resposta) ? resposta : resposta?.dados ?? [];
  const paginacao = Array.isArray(resposta) ? null : resposta?.paginacao ?? null;

  return {
    vendas,
    paginacao,
    carregando: query.isPending,
    erro: query.error?.message ?? null,
    recarregar: query.refetch,
  };
};

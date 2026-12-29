import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { listarVendas } from "@/features/vendas/api/vendasApi";
import { vendasKeys } from "@/features/vendas/hooks/vendasQueries";

// Referência estável enquanto não há resposta.
const SEM_TOTAIS = [];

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
  valorMin,
  valorMax,
} = {}) => {
  const params = { page, limit, sort, order };
  // Filtros opcionais: só entram quando presentes, para não
  // mudar a queryKey/cache das listagens sem filtro.
  if (ano) params.ano = ano;
  if (mes) params.mes = mes;
  if (valorMin != null) params.valorMin = valorMin;
  if (valorMax != null) params.valorMax = valorMax;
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
    // Soma de todos os registros do filtro, e não só os da página.
    valorTotal: resposta?.valorTotal ?? null,
    valorMedio: resposta?.valorMedio ?? null,
    totaisPorAno: resposta?.totaisPorAno ?? SEM_TOTAIS,
    carregando: query.isPending,
    erro: query.error?.message ?? null,
    recarregar: query.refetch,
  };
};

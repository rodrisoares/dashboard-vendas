import { useQuery } from "@tanstack/react-query";
import { buscarComparativo } from "@/features/vendas/api/vendasApi";
import { vendasKeys } from "@/features/vendas/hooks/vendasQueries";
import { NOMES_MESES } from "@/features/vendas/utils/vendas";

// Labels do eixo X (Jan..Dez) geradas no cliente — o payload do servidor só
// traz os totais, sem repetir os rótulos dos meses.
const LABELS_MESES = NOMES_MESES.slice(1);

/**
 * Busca o comparativo entre anos (GET /vendas/comparativo) via React Query.
 * O cruzamento e a variação YoY vêm prontos do servidor; aqui só anexamos os
 * rótulos dos meses para o formato que o view-model consome
 * ({ labels, series: [{ ano, valores, total, variacao }] }).
 *
 * @param anos anos a comparar (array já ordenado)
 * @param habilitado quando false, não dispara a requisição (ex.: modo comparativo desligado)
 * @param opcoes.intervalo ms entre reconsultas automáticas (false = desligado)
 */
export const useComparativo = (anos = [], habilitado = true, { intervalo = false } = {}) => {
  const ativo = habilitado && anos.length > 0;

  const query = useQuery({
    queryKey: vendasKeys.comparativo(anos),
    queryFn: () => buscarComparativo(anos),
    enabled: ativo,
    refetchInterval: intervalo,
  });

  return {
    comparativo: {
      labels: LABELS_MESES,
      series: query.data?.series ?? [],
    },
    carregando: query.isLoading,
    erro: query.error?.message ?? null,
    // Momento da última resposta do servidor (ms); 0 antes da primeira.
    atualizadoEm: query.dataUpdatedAt,
    recarregar: query.refetch,
  };
};

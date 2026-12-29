import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { buscarPeriodos } from "@/features/vendas/api/vendasApi";
import { vendasKeys } from "@/features/vendas/hooks/vendasQueries";
import { normalizarAno } from "@/features/vendas/utils/vendas";

/**
 * Anos com vendas cadastradas e, para cada um, os meses que têm lançamento
 * (GET /vendas/periodos). É o que alimenta os seletores de ano e de intervalo
 * de meses.
 *
 * Existe porque o resumo passou a vir recortado por período: uma resposta que
 * contém só Mar–Jun de 2024 não tem como dizer que existem também 2022 e 2023,
 * nem que 2024 tem dados de Janeiro a Dezembro. É uma linha por ano — payload
 * minúsculo perto do resumo completo que o dashboard baixava antes.
 */
export const usePeriodos = ({ intervalo = false } = {}) => {
  const query = useQuery({
    queryKey: vendasKeys.periodos,
    queryFn: buscarPeriodos,
    refetchInterval: intervalo,
  });

  // Registros sem ano chegam como `ano: null` e viram o sentinela SEM_ANO,
  // para não sumirem do seletor (ver utils/vendas.js).
  const periodos = useMemo(
    () =>
      (query.data ?? []).map((p) => ({
        ano: normalizarAno(p.ano),
        meses: p.meses ?? [],
      })),
    [query.data]
  );

  return {
    periodos,
    carregando: query.isPending,
    erro: query.error?.message ?? null,
    recarregar: query.refetch,
  };
};

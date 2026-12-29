import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { listarMetas } from "@/features/metas/api/metasApi";
import { metasKeys } from "@/features/metas/hooks/metasQueries";

/**
 * Busca todas as metas de um ano (GET /metas?ano=) e as separa em:
 * - `anual`:   a meta sem mês (mes = null), ou null;
 * - `mensais`: Map<mes, meta> com as metas mensais (mes 1..12).
 *
 * Só dispara para anos reais (> 0) — o sentinela "Sem ano" e o estado inicial
 * (null) não têm metas. Uma única query alimenta a meta anual e as mensais.
 */
export const useMetasAno = (ano) => {
  const ativo = typeof ano === "number" && ano > 0;

  const query = useQuery({
    queryKey: metasKeys.porAno(ano),
    queryFn: () => listarMetas(ano),
    enabled: ativo,
  });

  const dados = query.data;

  const { anual, mensais } = useMemo(() => {
    const metas = dados ?? [];
    return {
      anual: metas.find((m) => m.mes == null) ?? null,
      mensais: new Map(
        metas.filter((m) => m.mes != null).map((m) => [m.mes, m])
      ),
    };
  }, [dados]);

  return {
    anual,
    mensais,
    carregando: query.isLoading,
    // `refetch` ignora `enabled`: sem um ano real, não há o que buscar.
    recarregar: () => {
      if (ativo) query.refetch();
    },
  };
};

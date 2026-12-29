import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { buscarResumo } from "@/features/vendas/api/vendasApi";
import { vendasKeys } from "@/features/vendas/hooks/vendasQueries";
import { normalizarAno } from "@/features/vendas/utils/vendas";

/**
 * Total de cada mês de todos os anos (GET /vendas/resumo, sem recorte), para a
 * tela de gestão: alimenta a grade anual e diz se a meta do MÊS foi atingida
 * quando ele tem mais de um lançamento. São no máximo 12 linhas por ano.
 *
 * @returns porAno: Map<ano, Map<mes, { total, quantidade }>>
 */
export const useResumoPorAno = () => {
  const query = useQuery({
    queryKey: vendasKeys.resumo(),
    queryFn: () => buscarResumo(),
  });

  const porAno = useMemo(() => {
    const mapa = new Map();
    for (const { ano, mes, total, quantidade } of query.data ?? []) {
      const chave = normalizarAno(ano);
      if (!mapa.has(chave)) mapa.set(chave, new Map());
      mapa.get(chave).set(mes, { total, quantidade });
    }
    return mapa;
  }, [query.data]);

  return {
    porAno,
    carregando: query.isPending,
    erro: query.error?.message ?? null,
  };
};

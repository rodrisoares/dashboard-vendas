import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { listarMetas } from "@/features/metas/api/metasApi";
import { metasKeys } from "@/features/metas/hooks/metasQueries";

/**
 * Metas de todos os anos, para telas que misturam anos (a lista de vendas).
 * São no máximo 13 registros por ano, então cabem numa consulta só.
 *
 * @returns Map<ano, { anual: number|null, mensais: Map<mes, valor> }>
 */
export const useMetasPorAno = () => {
  const { data } = useQuery({
    queryKey: metasKeys.lista,
    queryFn: () => listarMetas(),
  });

  return useMemo(() => {
    const porAno = new Map();
    for (const { ano, mes, valor } of data ?? []) {
      if (!porAno.has(ano)) porAno.set(ano, { anual: null, mensais: new Map() });
      if (mes == null) porAno.get(ano).anual = valor;
      else porAno.get(ano).mensais.set(mes, valor);
    }
    return porAno;
  }, [data]);
};

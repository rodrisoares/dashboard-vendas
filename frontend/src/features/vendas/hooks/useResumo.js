import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { buscarResumo } from "@/features/vendas/api/vendasApi";
import { vendasKeys } from "@/features/vendas/hooks/vendasQueries";
import {
  SEM_ANO,
  calcularResumo,
  mesesDoResumo,
} from "@/features/vendas/utils/vendas";

/**
 * Busca o resumo agregado de UM período (ano + faixa de meses) e já devolve
 * os dados no formato que o gráfico e os cards consomem.
 *
 * Antes o dashboard baixava o resumo de todos os anos numa requisição só e
 * recortava tudo no navegador. Agora o recorte vai na query (?ano=&de=&ate=)
 * e o servidor devolve só o que a tela exibe.
 *
 * @param ano  ano selecionado; `null` desabilita a busca (nada selecionado)
 * @param de   primeiro mês do recorte
 * @param ate  último mês do recorte
 * @param opcoes.intervalo  ms entre reconsultas automáticas (false = desligado)
 */
export const useResumo = (ano, de, ate, { intervalo = false } = {}) => {
  const ativo = ano != null;

  // SEM_ANO é o sentinela para registros legados sem o campo `ano`. O filtro
  // do servidor é por igualdade, então não há valor de `ano` que os alcance:
  // nesse caso (só ele) buscamos sem o filtro de ano e separamos no cliente.
  const semAno = ano === SEM_ANO;

  const query = useQuery({
    queryKey: vendasKeys.resumo(ano, de, ate),
    queryFn: () => buscarResumo(semAno ? { de, ate } : { ano, de, ate }),
    enabled: ativo,
    refetchInterval: intervalo,
  });

  // `mesesDoResumo` filtra pelo ano normalizado: redundante quando o servidor
  // já filtrou (todas as linhas casam) e necessário no caso SEM_ANO. Uma única
  // passagem serve aos dois, sem ramificar o consumidor.
  const vendas = useMemo(
    () => (ativo ? mesesDoResumo(query.data ?? [], ano) : []),
    [query.data, ano, ativo]
  );

  const resumo = useMemo(() => calcularResumo(vendas), [vendas]);

  return {
    vendas,
    resumo,
    carregando: ativo && query.isPending,
    erro: query.error?.message ?? null,
    // Momento da última resposta do servidor (ms); 0 antes da primeira.
    atualizadoEm: query.dataUpdatedAt,
    recarregar: query.refetch,
  };
};

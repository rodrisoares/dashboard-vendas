import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  atualizarVenda,
  criarVenda,
  removerVenda,
  removerVendasLote,
} from "@/features/vendas/api/vendasApi";
import { vendasKeys } from "@/features/vendas/hooks/vendasQueries";

// Prefixo das listagens paginadas, que são o que aparece na tela de gestão e
// o único cache que dá para atualizar sem falar com o servidor.
const CHAVE_LISTAS = ["vendas", "lista"];

/**
 * Operações de escrita (criar, atualizar, excluir).
 *
 * Edição e exclusão são aplicadas ao cache das listagens ANTES da resposta do
 * servidor (update otimista): a linha muda ou some na hora, e volta ao estado
 * anterior se a requisição falhar. Antes, qualquer alteração só aparecia
 * depois do ciclo completo de invalidação + refetch.
 *
 * A criação não é otimista de propósito: a listagem é ordenada e paginada no
 * servidor, então um registro inserido "no chute" apareceria na posição errada
 * e pularia de lugar ao chegar a resposta — pior do que esperar.
 *
 * Cada operação devolve `{ ok, erro }` para a tela decidir o feedback; `salvar`
 * inclui `campos` ({ [campo]: mensagem }) quando a API recusa algum.
 */
export const useVendasMutations = () => {
  const queryClient = useQueryClient();

  /**
   * Invalida o que a alteração realmente afeta. Resumo e comparativo mudam a
   * cada valor alterado; `periodos` (anos/meses existentes) só muda quando um
   * mês passa a existir ou deixa de existir — não a cada edição de valor.
   */
  const invalidar = ({ periodos = true } = {}) => {
    queryClient.invalidateQueries({ queryKey: CHAVE_LISTAS });
    queryClient.invalidateQueries({ queryKey: ["vendas", "resumo"] });
    queryClient.invalidateQueries({ queryKey: ["vendas", "comparativo"] });
    if (periodos) {
      queryClient.invalidateQueries({ queryKey: vendasKeys.periodos });
    }
  };

  // Guarda o conteúdo atual das listagens e aplica `transformar` a cada uma.
  // O retorno serve de ponto de restauração caso a requisição falhe.
  const aplicarNasListas = async (transformar) => {
    // Sem cancelar, um refetch em voo poderia sobrescrever o valor otimista
    // com o estado antigo do servidor ao chegar.
    await queryClient.cancelQueries({ queryKey: CHAVE_LISTAS });
    const anteriores = queryClient.getQueriesData({ queryKey: CHAVE_LISTAS });

    queryClient.setQueriesData({ queryKey: CHAVE_LISTAS }, (cache) => {
      if (!cache?.dados) return cache;
      return { ...cache, dados: transformar(cache.dados) };
    });

    return anteriores;
  };

  const restaurar = (anteriores) => {
    anteriores?.forEach(([chave, dados]) => queryClient.setQueryData(chave, dados));
  };

  const salvarMutation = useMutation({
    mutationFn: ({ dados, id }) =>
      id ? atualizarVenda(id, dados) : criarVenda(dados),
    onMutate: async ({ dados, id }) => {
      if (!id) return {}; // criação: nada a atualizar otimisticamente
      const anteriores = await aplicarNasListas((linhas) =>
        linhas.map((v) => (v._id === id ? { ...v, ...dados } : v))
      );
      return { anteriores };
    },
    onError: (_erro, _variaveis, contexto) => restaurar(contexto?.anteriores),
  });

  const excluirMutation = useMutation({
    mutationFn: (id) => removerVenda(id),
    onMutate: async (id) => {
      const anteriores = await aplicarNasListas((linhas) =>
        linhas.filter((v) => v._id !== id)
      );
      return { anteriores };
    },
    onError: (_erro, _variaveis, contexto) => restaurar(contexto?.anteriores),
  });

  /**
   * Cria (sem id) ou atualiza (com id).
   * @param vendaAnterior registro antes da edição, para saber se o mês/ano
   *   mudou — só nesse caso a lista de períodos precisa ser reconsultada.
   */
  const salvar = async (dados, id, vendaAnterior = null) => {
    const mudouPeriodo =
      !id ||
      vendaAnterior?.ano !== dados.ano ||
      vendaAnterior?.mes !== dados.mes;

    try {
      await salvarMutation.mutateAsync({ dados, id });
      return { ok: true };
    } catch (e) {
      return { ok: false, erro: e.message, campos: e.campos };
    } finally {
      invalidar({ periodos: mudouPeriodo });
    }
  };

  const excluirLoteMutation = useMutation({
    mutationFn: (ids) => removerVendasLote(ids),
    onMutate: async (ids) => {
      const anteriores = await aplicarNasListas((linhas) =>
        linhas.filter((v) => !ids.includes(v._id))
      );
      return { anteriores };
    },
    onError: (_erro, _variaveis, contexto) => restaurar(contexto?.anteriores),
  });

  const excluir = async (id) => {
    try {
      await excluirMutation.mutateAsync(id);
      return { ok: true };
    } catch (e) {
      return { ok: false, erro: e.message };
    } finally {
      // Uma exclusão pode esvaziar um mês inteiro, então os períodos entram.
      invalidar();
    }
  };

  /**
   * Exclui vários registros numa requisição só. Um laço de DELETEs no cliente
   * esgotaria a cota de escrita (30 por janela) numa seleção grande — é o
   * mesmo problema que o lote de metas resolveu.
   */
  const excluirLote = async (ids) => {
    if (ids.length === 0) return { ok: true, removidas: 0 };
    try {
      const { removidas } = await excluirLoteMutation.mutateAsync(ids);
      return { ok: true, removidas };
    } catch (e) {
      return { ok: false, erro: e.message };
    } finally {
      invalidar();
    }
  };

  return {
    salvar,
    excluir,
    excluirLote,
    salvando: salvarMutation.isPending,
    excluindoLote: excluirLoteMutation.isPending,
    // id da venda sendo excluída no momento (para o spinner na linha)
    excluindoId: excluirMutation.isPending ? excluirMutation.variables : null,
  };
};

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  atualizarMeta,
  criarMeta,
  removerMeta,
  salvarMetasLote,
} from "@/features/metas/api/metasApi";
import { metasKeys } from "@/features/metas/hooks/metasQueries";

/**
 * Operações de escrita das metas. Ao concluir, invalida o cache de metas para
 * o dashboard refletir a mudança. Cada ação devolve `{ ok, erro }` para a tela
 * decidir o feedback (toast).
 *
 * `salvarMetaAnual` concentra a regra: define, atualiza ou limpa a meta anual
 * de um ano a partir do valor informado e da meta já existente.
 */
export const useMetasMutations = () => {
  const queryClient = useQueryClient();
  const invalidar = () =>
    queryClient.invalidateQueries({ queryKey: metasKeys.todas });

  const salvarMutation = useMutation({
    mutationFn: ({ id, dados }) =>
      id ? atualizarMeta(id, dados) : criarMeta(dados),
    onSuccess: invalidar,
  });

  const removerMutation = useMutation({
    mutationFn: (id) => removerMeta(id),
    onSuccess: invalidar,
  });

  const salvarMensaisMutation = useMutation({
    mutationFn: ({ ano, metas }) => salvarMetasLote(ano, metas),
    onSuccess: invalidar,
  });

  /**
   * @param ano ano da meta anual
   * @param valor valor desejado (number). <= 0 ou NaN limpa a meta existente.
   * @param metaExistente meta anual atual (ou null)
   */
  const salvarMetaAnual = async (ano, valor, metaExistente = null) => {
    const numero = Number(valor);
    const limpar = !Number.isFinite(numero) || numero <= 0;

    try {
      if (limpar) {
        // Sem meta antes e nada a salvar: no-op silencioso.
        if (!metaExistente) return { ok: true, vazio: true };
        await removerMutation.mutateAsync(metaExistente._id);
        return { ok: true, removida: true };
      }

      if (metaExistente) {
        await salvarMutation.mutateAsync({
          id: metaExistente._id,
          dados: { valor: numero },
        });
      } else {
        // mes omitido → meta anual (mes = null no servidor)
        await salvarMutation.mutateAsync({ dados: { ano, valor: numero } });
      }
      return { ok: true };
    } catch (e) {
      return { ok: false, erro: e.message };
    }
  };

  /**
   * Salva várias metas mensais de uma vez. `alteracoes` já vem filtrado pelo
   * chamador (só os meses que mudaram), cada item:
   *   { ano, mes, valor }
   * Valor <= 0/vazio remove a meta daquele mês. Se a API recusar algum valor,
   * `campos` traz { [mes]: mensagem }.
   *
   * Vai tudo numa requisição a PUT /metas/lote. Antes era uma requisição por
   * mês, em série: além de lento, salvar os 12 meses consumia 12 das 30
   * escritas permitidas por janela — dois salvamentos e o usuário ficava
   * bloqueado por 15 minutos.
   */
  const salvarMetasMensais = async (alteracoes = []) => {
    if (alteracoes.length === 0) return { ok: true, vazio: true };

    // O editor trabalha sempre sobre um único ano.
    const ano = alteracoes[0].ano;
    const metas = alteracoes.map(({ mes, valor }) => {
      const numero = Number(valor);
      return {
        mes,
        // null = remover a meta do mês (campo vazio ou zero no editor)
        valor: Number.isFinite(numero) && numero > 0 ? numero : null,
      };
    });

    try {
      await salvarMensaisMutation.mutateAsync({ ano, metas });
      return { ok: true, alteradas: metas.length };
    } catch (e) {
      // A API aponta a posição no lote ("metas.0.valor"); o editor, o mês.
      const campos = {};
      metas.forEach(({ mes }, i) => {
        const mensagem = e.campos?.[`metas.${i}.valor`];
        if (mensagem) campos[mes] = mensagem;
      });
      return { ok: false, erro: e.message, campos };
    }
  };

  return {
    salvarMetaAnual,
    salvarMetasMensais,
    salvando:
      salvarMutation.isPending ||
      removerMutation.isPending ||
      salvarMensaisMutation.isPending,
  };
};

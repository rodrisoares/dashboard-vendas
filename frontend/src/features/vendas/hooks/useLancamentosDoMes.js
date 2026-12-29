import { useQuery } from "@tanstack/react-query";
import { listarVendas } from "@/features/vendas/api/vendasApi";
import { vendasKeys } from "@/features/vendas/hooks/vendasQueries";

// Um mês costuma ter um ou dois lançamentos; o teto existe só para a consulta
// não crescer sem limite num mês atípico.
const LIMITE = 20;

/**
 * Lançamentos já cadastrados num mês/ano, para o formulário avisar sobre
 * duplicidade antes de enviar.
 *
 * O domínio permite vários lançamentos no mesmo mês de propósito (o /resumo
 * soma os valores e conta `quantidade`), então isto é um aviso, não um
 * bloqueio: existe para o usuário perceber que está criando um segundo
 * registro quando a intenção era corrigir o primeiro.
 *
 * @param ano        ano selecionado no formulário
 * @param mes        mês selecionado no formulário
 * @param ignorarId  id do registro em edição (não conta como duplicata de si mesmo)
 */
export const useLancamentosDoMes = (ano, mes, ignorarId) => {
  const ativo = Number.isInteger(ano) && Number.isInteger(mes);
  const params = { ano, mes, limit: LIMITE };

  const query = useQuery({
    queryKey: vendasKeys.lista(params),
    queryFn: () => listarVendas(params),
    enabled: ativo,
  });

  const todos = query.data?.dados ?? [];
  const existentes = todos.filter((v) => v._id !== ignorarId);

  return { existentes, carregando: ativo && query.isPending };
};

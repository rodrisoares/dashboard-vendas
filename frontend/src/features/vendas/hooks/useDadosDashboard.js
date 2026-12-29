import { useMemo } from "react";
import { useMetasAno } from "@/features/metas/hooks/useMetasAno";
import { useComparativo } from "@/features/vendas/hooks/useComparativo";
import { useResumo } from "@/features/vendas/hooks/useResumo";
import { calcularProjecao } from "@/features/vendas/utils/indicadores";

/**
 * Tudo o que o dashboard busca além dos períodos, a partir dos filtros em vigor:
 * resumo do recorte, comparação com o ano anterior, comparativo e projeção.
 *
 * @param f         filtros (useFiltrosVendas)
 * @param periodos  resultado de usePeriodos
 * @param opcoes.intervalo         ms entre reconsultas automáticas (false = não)
 * @param opcoes.editorMetasAberto busca também as bases das ações rápidas dele
 */
export const useDadosDashboard = (
  f,
  periodos,
  { intervalo = false, editorMetasAberto = false } = {}
) => {
  // Resumo do recorte em tela — o servidor devolve só os meses do intervalo
  // selecionado, em vez de todos os anos para o navegador filtrar depois.
  const atual = useResumo(f.ano, f.mesDe, f.mesAte, { intervalo });

  // Mesmo recorte de meses no ano anterior, para a variação YoY dos cards.
  const anterior = useResumo(f.anoAnterior, f.mesDe, f.mesAte, { intervalo });
  const resumoAnterior = anterior.vendas.length > 0 ? anterior.resumo : null;

  // Comparativo entre anos: buscado no servidor (agregação + variação YoY),
  // só quando o modo comparativo está ativo.
  const cmp = useComparativo(f.anosComparacao, f.comparar, { intervalo });

  // Metas do ano anterior: base de uma das ações rápidas do editor, então só são
  // buscadas com ele aberto.
  const metasAnoAnterior = useMetasAno(editorMetasAberto ? f.anoAnterior : null);

  // Ano atual e anterior INTEIROS (1 a 12), e não o recorte em tela: a projeção
  // não pode mudar com o filtro, e a sugestão de metas preenche os doze meses.
  const anoCompleto = useResumo(f.comparar ? null : f.ano, 1, 12, { intervalo });
  const anoAnteriorCompleto = useResumo(
    !f.comparar || editorMetasAberto ? f.anoAnterior : null,
    1,
    12,
    { intervalo }
  );
  const realizadoAnoAnterior = useMemo(
    () => new Map(anoAnteriorCompleto.vendas.map((v) => [v.mes, v.total])),
    [anoAnteriorCompleto.vendas]
  );

  const projecaoPronta =
    !anoCompleto.carregando &&
    !anoAnteriorCompleto.carregando &&
    !anoCompleto.erro &&
    !anoAnteriorCompleto.erro;
  const projecao = useMemo(() => {
    const resultado = calcularProjecao({
      ano: f.ano,
      vendas: anoCompleto.vendas,
      vendasAnteriores: anoAnteriorCompleto.vendas,
    });
    // Sem os dois anos em mãos, o card fica em "—": um valor calculado só com
    // parte dos dados mudaria sozinho logo depois.
    return resultado && !projecaoPronta ? { valor: null, metodo: null } : resultado;
  }, [f.ano, anoCompleto.vendas, anoAnteriorCompleto.vendas, projecaoPronta]);

  // Estados de carregamento/erro combinados: no modo comparativo, dependem
  // também da requisição do comparativo.
  const carregando =
    periodos.carregando || atual.carregando || (f.comparar && cmp.carregando);
  const erro = periodos.erro || atual.erro || (f.comparar ? cmp.erro : null);

  // Recarrega o que está em tela (períodos e resumo sempre; comparativo
  // quando ativo). O resumo do ano anterior acompanha, para o selo de
  // variação dos cards não ficar defasado em relação ao valor principal.
  const recarregar = () => {
    periodos.recarregar();
    atual.recarregar();
    if (f.anoAnterior != null) anterior.recarregar();
    if (f.comparar) {
      cmp.recarregar();
      return;
    }
    anoCompleto.recarregar();
    if (f.anoAnterior != null) anoAnteriorCompleto.recarregar();
  };

  return {
    vendas: atual.vendas,
    resumo: atual.resumo,
    resumoAnterior,
    comparativo: cmp.comparativo,
    projecao,
    metasAnoAnterior: metasAnoAnterior.mensais,
    realizadoAnoAnterior,
    carregando,
    erro,
    // Momento da última resposta do que está em tela (ms); 0 antes da primeira.
    atualizadoEm: f.comparar ? cmp.atualizadoEm : atual.atualizadoEm,
    recarregar,
  };
};

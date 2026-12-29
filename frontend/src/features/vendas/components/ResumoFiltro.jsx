import Chips from "@/components/Chips";
import {
  NOMES_MESES_COMPLETOS,
  formatarReal,
} from "@/features/vendas/utils/vendas";

/**
 * Filtros em vigor na tela de gestão, cada um com seu ✕, e os números do que foi
 * filtrado (todas as páginas).
 *
 * @param filtros { ano, mes, valorMin, valorMax } (null = sem filtro)
 */
const ResumoFiltro = ({ filtros, onMudar, quantidade, valorTotal, valorMedio }) => {
  // Os limites são inclusivos e aparecem por extenso: abreviar R$ 1.234 para
  // "R$ 1,2 mil" mostraria um filtro diferente do aplicado.
  const textos = {
    ano: () => filtros.ano,
    mes: () => NOMES_MESES_COMPLETOS[filtros.mes] ?? filtros.mes,
    valorMin: () => `a partir de ${formatarReal(filtros.valorMin)}`,
    valorMax: () => `até ${formatarReal(filtros.valorMax)}`,
  };
  const nomes = {
    ano: "ano",
    mes: "mês",
    valorMin: "valor mínimo",
    valorMax: "valor máximo",
  };

  const chips = Object.keys(textos)
    .filter((campo) => filtros[campo] != null)
    .map((campo) => ({
      id: campo,
      texto: textos[campo](),
      onRemover: () => onMudar({ [campo]: null }),
      rotuloRemover: `Remover filtro de ${nomes[campo]}`,
    }));

  return (
    <div className="resumo-filtro">
      <Chips chips={chips} />
      {quantidade > 0 && (
        <dl className="resumo-filtro__numeros">
          <div>
            <dt>Registros</dt>
            <dd>{quantidade}</dd>
          </div>
          {valorTotal != null && (
            <div>
              <dt>Total</dt>
              <dd>{formatarReal(valorTotal)}</dd>
            </div>
          )}
          {valorMedio != null && (
            <div>
              <dt>Média por registro</dt>
              <dd>{formatarReal(valorMedio)}</dd>
            </div>
          )}
        </dl>
      )}
    </div>
  );
};

export default ResumoFiltro;

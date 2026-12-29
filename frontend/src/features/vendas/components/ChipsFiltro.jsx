import Icone from "@/components/Icone";
import { NOMES_MESES, rotuloAno } from "@/features/vendas/utils/vendas";

/**
 * Resumo do recorte em vigor, logo acima do gráfico.
 *
 * Os selects da toolbar já mostram o período, mas se perdem no meio dos
 * controles; aqui o usuário lê de uma vez o que está filtrando e desfaz cada
 * parte no mesmo lugar.
 *
 * O ✕ só aparece onde existe um padrão para voltar: o período volta ao ano
 * inteiro, a linha de média desliga, o comparativo volta ao modo único. O ano
 * é um chip informativo — sempre há um ano selecionado, então "remover o ano"
 * não significa nada, e um botão sem efeito previsível ensina o usuário a
 * desconfiar dos outros.
 */
const ChipsFiltro = ({
  comparar,
  ano,
  mesDe,
  mesAte,
  mesesDisponiveis,
  anosComparacao,
  mostrarMedia,
  onLimparPeriodo,
  onLimparMedia,
  onSairDoComparativo,
}) => {
  const chips = [];

  if (comparar) {
    chips.push({
      id: "comparativo",
      texto: `Comparando ${anosComparacao.map(rotuloAno).join(" · ")}`,
      onRemover: onSairDoComparativo,
      rotuloRemover: "Voltar ao modo de ano único",
    });
  } else {
    chips.push({ id: "ano", texto: rotuloAno(ano) });

    // O período só vira chip quando é de fato um recorte: cobrindo todos os
    // meses disponíveis, ele não informa nada que o chip de ano já não diga.
    const primeiro = mesesDisponiveis[0];
    const ultimo = mesesDisponiveis[mesesDisponiveis.length - 1];
    const recortado =
      mesesDisponiveis.length > 0 && (mesDe !== primeiro || mesAte !== ultimo);

    if (recortado) {
      const rotulo =
        mesDe === mesAte
          ? NOMES_MESES[mesDe]
          : `${NOMES_MESES[mesDe]}–${NOMES_MESES[mesAte]}`;
      chips.push({
        id: "periodo",
        texto: rotulo,
        onRemover: onLimparPeriodo,
        rotuloRemover: "Voltar ao ano inteiro",
      });
    }

    if (mostrarMedia) {
      chips.push({
        id: "media",
        texto: "Linha de média",
        onRemover: onLimparMedia,
        rotuloRemover: "Ocultar a linha de média",
      });
    }
  }

  return (
    <div className="chips-filtro" aria-label="Filtros aplicados">
      {chips.map((chip) => (
        <span className="chip-filtro" key={chip.id}>
          {chip.texto}
          {chip.onRemover && (
            <button
              type="button"
              className="chip-filtro__remover"
              onClick={chip.onRemover}
              title={chip.rotuloRemover}
            >
              <Icone nome="fechar" tamanho={13} rotulo={chip.rotuloRemover} />
            </button>
          )}
        </span>
      ))}
    </div>
  );
};

export default ChipsFiltro;

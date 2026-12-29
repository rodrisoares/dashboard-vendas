import Icone from "@/components/Icone";
import { TIPOS_VISUALIZACAO as TIPOS } from "@/config/constants";
import { rotuloAno } from "@/features/vendas/utils/vendas";

const MODOS = [
  { valor: false, rotulo: "Ano único" },
  { valor: true, rotulo: "Comparativo" },
];

/**
 * Barra de filtros (o QUE / COMO visualizar). As ações globais (atualizar,
 * auto-refresh, personalizar) e o período do modo único ficam na toolbar do
 * dashboard, não aqui.
 *
 * O modo de visualização virou um controle segmentado "Ano único |
 * Comparativo". Antes era uma caixa de seleção solta chamada "Comparar anos",
 * e a tela inteira mudava de comportamento conforme ela — incluindo quais
 * outros controles apareciam. Com dois modos nomeados lado a lado, fica
 * explícito em qual deles a pessoa está.
 *
 * A meta anual saiu daqui: agora é editada no próprio card "% da Meta", onde
 * o resultado dela aparece. Estava dentro de um "Mais filtros" recolhível —
 * um dos controles mais importantes do dashboard, escondido atrás de um clique.
 *
 * Props agrupadas por contexto:
 * - `visualizacao`: { tipo, onTipoChange, comparar, onCompararChange }
 * - `unico`:        { mostrarMedia, onMostrarMediaChange }
 * - `comparacao`:   { anos, onToggle }
 */
const Filters = ({
  visualizacao,
  anos,
  unico,
  comparacao,
  onEditarMetasMensais,
}) => {
  const { tipo, onTipoChange, comparar, onCompararChange } = visualizacao;

  // No comparativo a pizza não faz sentido (várias séries)
  const tiposDisponiveis = comparar
    ? TIPOS.filter((t) => t.valor !== "pie")
    : TIPOS;

  return (
    <div className="filtros">
      <div className="filtros__linha">
        <div
          className="segmentado"
          role="group"
          aria-label="Modo de visualização"
        >
          {MODOS.map((modo) => (
            <button
              key={String(modo.valor)}
              type="button"
              className={`segmentado__opcao ${
                comparar === modo.valor ? "segmentado__opcao--ativa" : ""
              }`}
              onClick={() => onCompararChange(modo.valor)}
              aria-pressed={comparar === modo.valor}
            >
              {modo.rotulo}
            </button>
          ))}
        </div>

        <div className="filtros__grupo" role="group" aria-label="Tipo de gráfico">
          {tiposDisponiveis.map((t) => (
            <button
              key={t.valor}
              className={`chip ${tipo === t.valor ? "chip--ativo" : ""}`}
              onClick={() => onTipoChange(t.valor)}
              type="button"
              aria-pressed={tipo === t.valor}
            >
              <Icone nome={t.valor} tamanho={15} />
              {t.rotulo}
            </button>
          ))}
        </div>
      </div>

      <div className="filtros__linha filtros__linha--secundaria">
        {comparar ? (
          <div
            className="filtros__anos"
            role="group"
            aria-label="Anos para comparar"
          >
            {anos.map((a) => (
              <button
                key={a}
                type="button"
                className={`chip ${comparacao.anos.includes(a) ? "chip--ativo" : ""}`}
                onClick={() => comparacao.onToggle(a)}
                aria-pressed={comparacao.anos.includes(a)}
              >
                {rotuloAno(a)}
              </button>
            ))}
          </div>
        ) : (
          <>
            <label className="filtros__check">
              <input
                type="checkbox"
                checked={unico.mostrarMedia}
                onChange={(e) => unico.onMostrarMediaChange(e.target.checked)}
              />
              Linha de média
            </label>

            {onEditarMetasMensais && (
              <button
                className="btn btn--pequeno"
                type="button"
                onClick={onEditarMetasMensais}
                title="Definir metas por mês"
              >
                <Icone nome="meta" tamanho={15} /> Metas mensais
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Filters;

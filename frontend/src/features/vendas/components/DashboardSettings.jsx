import Icone from "@/components/Icone";
import { useModalTituloId } from "@/components/modalTitulo";
import { CARDS_DASHBOARD, TIPOS_VISUALIZACAO } from "@/config/constants";
import { useDashboardConfig } from "@/context/dashboardConfig";

// Mapa id -> rótulo dos cards, para exibir na lista de personalização
const ROTULO_CARD = Object.fromEntries(
  CARDS_DASHBOARD.map((c) => [c.id, c.rotulo])
);

/**
 * Conteúdo do painel de personalização do dashboard (renderizado dentro de um
 * Modal). Permite reordenar e ocultar os cards de indicadores e escolher o
 * gráfico exibido por padrão. As mudanças são persistidas pelo contexto.
 */
const DashboardSettings = ({
  graficoPadrao,
  onGraficoPadraoChange,
  onRestaurar,
  onFechar,
}) => {
  const tituloId = useModalTituloId();
  const { config, alternarCard, moverCard } = useDashboardConfig();

  const { ordemCards, cardsOcultos } = config;

  return (
    <div className="config">
      <h2 className="config__titulo" id={tituloId}>Personalizar dashboard</h2>

      <section className="config__secao">
        <h3 className="config__subtitulo">Cards de indicadores</h3>
        <p className="config__ajuda">
          Reordene ou oculte os cards exibidos no topo do dashboard.
        </p>
        <ul className="config__lista">
          {ordemCards.map((id, i) => {
            const visivel = !cardsOcultos.includes(id);
            return (
              <li key={id} className="config__item">
                <label className="config__check">
                  <input
                    type="checkbox"
                    checked={visivel}
                    onChange={() => alternarCard(id)}
                  />
                  {ROTULO_CARD[id] ?? id}
                </label>
                <div className="config__mover">
                  <button
                    type="button"
                    className="btn-icone"
                    onClick={() => moverCard(id, -1)}
                    disabled={i === 0}
                    aria-label={`Mover ${ROTULO_CARD[id] ?? id} para cima`}
                    title="Mover para cima"
                  >
                    <Icone nome="alta" tamanho={15} />
                  </button>
                  <button
                    type="button"
                    className="btn-icone"
                    onClick={() => moverCard(id, 1)}
                    disabled={i === ordemCards.length - 1}
                    aria-label={`Mover ${ROTULO_CARD[id] ?? id} para baixo`}
                    title="Mover para baixo"
                  >
                    <Icone nome="baixa" tamanho={15} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="config__secao">
        <h3 className="config__subtitulo">Gráfico padrão</h3>
        <p className="config__ajuda">
          Aplica na hora e passa a ser a visualização usada ao abrir o dashboard.
        </p>
        <label className="config__campo">
          <select
            value={graficoPadrao}
            onChange={(e) => onGraficoPadraoChange(e.target.value)}
          >
            {TIPOS_VISUALIZACAO.map((t) => (
              <option key={t.valor} value={t.valor}>
                {t.rotulo}
              </option>
            ))}
          </select>
        </label>
      </section>

      <div className="config__acoes">
        <button type="button" className="btn" onClick={onRestaurar}>
          Restaurar padrão
        </button>
        <button type="button" className="btn btn--primaria" onClick={onFechar}>
          Concluir
        </button>
      </div>
    </div>
  );
};

export default DashboardSettings;

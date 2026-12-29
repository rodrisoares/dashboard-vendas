import Icone from "@/components/Icone";
import MenuAcoes from "@/components/MenuAcoes";
import PeriodoSelector from "@/features/vendas/components/PeriodoSelector";
import { formatarDataHora, rotuloAno } from "@/features/vendas/utils/vendas";

const formatadorHora = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
});

/** "Atualizado às 14:32"; com a aba aberta desde outro dia, inclui a data. */
const rotuloAtualizacao = (instante) => {
  const data = new Date(instante);
  return data.toDateString() === new Date().toDateString()
    ? `Atualizado às ${formatadorHora.format(data)}`
    : `Atualizado em ${formatarDataHora(data)}`;
};

/**
 * Barra do topo do dashboard: o que está em tela, período, atualização dos dados e
 * ações secundárias.
 *
 * @param f filtros (useFiltrosVendas)
 * @param onMetasMensais null tira a opção do menu
 */
const DashboardToolbar = ({
  f,
  atualizadoEm,
  autoRefresh,
  onAutoRefreshChange,
  onAtualizar,
  onPersonalizar,
  onMetasMensais,
}) => {
  // Contexto da toolbar: título + período legível da view atual. No modo único
  // o período não é repetido em texto — os próprios selects ao lado o mostram.
  const contexto = f.comparar
    ? {
        titulo: "Comparativo anual",
        periodo: f.anosComparacao.map(rotuloAno).join(" · "),
      }
    : { titulo: "Vendas", periodo: "" };

  return (
    <div className="dashboard__toolbar">
      <div className="toolbar__contexto">
        <span className="toolbar__titulo">{contexto.titulo}</span>
        {contexto.periodo && (
          <span className="toolbar__periodo">{contexto.periodo}</span>
        )}
        {atualizadoEm > 0 && (
          <span className="toolbar__atualizado">
            {rotuloAtualizacao(atualizadoEm)}
          </span>
        )}
      </div>

      <div className="toolbar__acoes">
        {!f.comparar && (
          <PeriodoSelector
            anos={f.anos}
            ano={f.ano}
            onAnoChange={f.setAno}
            mesInicial={f.mesInicial}
            mesFinal={f.mesFinal}
            onMesInicialChange={f.setMesInicial}
            onMesFinalChange={f.setMesFinal}
            mesesDisponiveis={f.mesesDisponiveis}
          />
        )}

        {/* Atualizar e Auto tratam do mesmo assunto — recarregar os dados —
            então viram um único controle dividido, em vez de dois botões
            soltos competindo por espaço com o resto da barra. */}
        <div className="split" role="group" aria-label="Atualização dos dados">
          <button
            className="split__principal"
            type="button"
            onClick={onAtualizar}
          >
            <Icone nome="atualizar" tamanho={16} /> Atualizar
          </button>
          <button
            className={`split__secundario ${autoRefresh ? "split__secundario--ativo" : ""}`}
            type="button"
            onClick={() => onAutoRefreshChange(!autoRefresh)}
            aria-pressed={autoRefresh}
            title={
              autoRefresh
                ? "Desligar a atualização automática"
                : "Atualizar automaticamente a cada 15s"
            }
          >
            <Icone
              nome="auto"
              tamanho={16}
              className={autoRefresh ? "girando" : ""}
              rotulo="Atualização automática a cada 15 segundos"
            />
          </button>
        </div>

        <MenuAcoes
          acoes={[
            {
              id: "personalizar",
              rotulo: "Personalizar dashboard",
              icone: "configurar",
              onSelecionar: onPersonalizar,
            },
            onMetasMensais && {
              id: "metas",
              rotulo: "Metas mensais",
              icone: "meta",
              onSelecionar: onMetasMensais,
            },
          ].filter(Boolean)}
        />
      </div>
    </div>
  );
};

export default DashboardToolbar;

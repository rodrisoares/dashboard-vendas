import { Suspense, lazy } from "react";
import Icone from "@/components/Icone";
import { SkeletonChart } from "@/components/Skeleton";
import TabelaDados from "@/components/TabelaDados";
import EmptyState from "@/features/vendas/components/EmptyState";

// O Chart.js responde por boa parte do bundle e só é necessário quando há um
// gráfico em tela — no modo "lista" não é carregado nunca. Carregar sob
// demanda tira esse peso do primeiro carregamento.
const SalesChart = lazy(() => import("@/features/vendas/components/SalesChart"));

/**
 * Miolo do painel do dashboard: gráfico ou lista, ou o estado que ocupa o lugar
 * deles (carregando, erro, sem dados).
 *
 * @param vm    resultado de construirVisualizacao
 * @param semAnos comparativo sem nenhum ano marcado
 * @param chave muda para reiniciar a animação de entrada
 */
const AreaVisualizacao = ({
  vm,
  tipo,
  chave,
  carregando,
  erro,
  semDadosNoSistema,
  semAnos,
  podeLimparPeriodo,
  onRecarregar,
  onAdicionar,
  onLimparPeriodo,
  onSelecionarPonto,
}) => {
  const modoLista = tipo === "lista";

  const conteudo = () => {
    if (carregando) return <SkeletonChart />;
    if (erro) {
      return (
        <div className="estado estado--erro">
          <p>
            <Icone nome="erro" tamanho={18} /> {erro}
          </p>
          <button className="btn" type="button" onClick={onRecarregar}>
            Tentar novamente
          </button>
        </div>
      );
    }
    if (semDadosNoSistema) return <EmptyState onAdicionar={onAdicionar} />;
    if (semAnos) return <EmptyState variante="semAnos" />;
    if (!vm.temDados) {
      return (
        <EmptyState
          variante="periodo"
          onAdicionar={onLimparPeriodo}
          podeLimpar={podeLimparPeriodo}
        />
      );
    }
    return (
      <div className="grafico__anim" key={chave}>
        {modoLista ? (
          <div className="lista-detalhe">
            <TabelaDados colunas={vm.tabela.colunas} linhas={vm.tabela.linhas} />
          </div>
        ) : (
          <Suspense fallback={<SkeletonChart />}>
            <SalesChart
              labels={vm.dadosGrafico.labels}
              series={vm.dadosGrafico.series}
              tipo={tipo}
              linhas={vm.linhasRef}
              titulo={vm.tituloGrafico}
              onSelecionarPonto={onSelecionarPonto}
            />
          </Suspense>
        )}
      </div>
    );
  };

  return (
    <div className={`grafico ${modoLista ? "grafico--lista" : ""}`}>{conteudo()}</div>
  );
};

export default AreaVisualizacao;

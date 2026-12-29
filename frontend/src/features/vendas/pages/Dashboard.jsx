import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CONFIG_PADRAO, INTERVALO_AUTO_REFRESH } from "@/config/constants";
import { useDashboardConfig } from "@/context/dashboardConfig";
import { useDadosDashboard } from "@/features/vendas/hooks/useDadosDashboard";
import { usePeriodos } from "@/features/vendas/hooks/usePeriodos";
import { useFiltrosVendas } from "@/features/vendas/hooks/useFiltrosVendas";
import { SEM_ANO } from "@/features/vendas/utils/vendas";
import { useEdicaoMetas } from "@/features/metas/hooks/useEdicaoMetas";
import {
  aplicarConfigCards,
  construirVisualizacao,
} from "@/features/vendas/utils/viewModel";
import AreaVisualizacao from "@/features/vendas/components/AreaVisualizacao";
import AtalhosPeriodo from "@/features/vendas/components/AtalhosPeriodo";
import ChipsFiltro from "@/features/vendas/components/ChipsFiltro";
import DashboardSettings from "@/features/vendas/components/DashboardSettings";
import DashboardToolbar from "@/features/vendas/components/DashboardToolbar";
import Filters from "@/features/vendas/components/Filters";
import MetasMensaisEditor from "@/features/metas/components/MetasMensaisEditor";
import SummaryCards from "@/components/SummaryCards";
import Modal from "@/components/Modal";
import { SkeletonCards } from "@/components/Skeleton";

/**
 * Página de análise (rota /): cards, filtros e visualização das vendas
 * agregadas. O tipo de visualização inclui os gráficos (barra/linha/rosca)
 * e o modo "lista", que troca o gráfico pela tabela detalhada no mesmo lugar.
 *
 * Aqui fica só a composição: as buscas estão em useDadosDashboard, as metas em
 * useEdicaoMetas e o que cada parte mostra, nos componentes.
 */
function Dashboard() {
  const navigate = useNavigate();
  const { config, definirGraficoPadrao, restaurarPadrao } = useDashboardConfig();
  const [configAberta, setConfigAberta] = useState(false);
  const [metasMensaisAberto, setMetasMensaisAberto] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  // Períodos disponíveis (anos e meses com lançamento): alimenta os seletores
  // e diz se há qualquer venda cadastrada. É uma linha por ano.
  //
  // `autoRefresh` vira o refetchInterval das próprias queries, em vez de um
  // setInterval chamando refetch: assim o React Query pausa sozinho quando a
  // aba perde o foco e não empilha requisições, porque só reagenda depois que
  // a anterior termina. Os períodos também entram, para um mês recém-lançado
  // aparecer sozinho.
  const intervalo = autoRefresh ? INTERVALO_AUTO_REFRESH : false;
  const periodos = usePeriodos({ intervalo });
  const f = useFiltrosVendas(periodos.periodos, {
    graficoPadrao: config.graficoPadrao,
  });

  const dados = useDadosDashboard(f, periodos, {
    intervalo,
    editorMetasAberto: metasMensaisAberto,
  });
  const metas = useEdicaoMetas(f.ano);
  // Registros antigos sem ano: não há como dar meta a eles nem filtrá-los na
  // tela de gestão.
  const temAno = f.ano !== SEM_ANO;

  const atualizar = () => {
    dados.recarregar();
    metas.recarregar();
  };

  const primeiroMes = f.mesesDisponiveis[0];
  const ultimoMes = f.mesesDisponiveis[f.mesesDisponiveis.length - 1];
  const vendoTudo = f.mesDe === primeiroMes && f.mesAte === ultimoMes;

  // Um ano encerrado visto por inteiro responde pela meta anual cheia, mesmo que
  // faltem lançamentos em alguns meses. Nos demais casos, valem os meses em tela.
  const metaDoAnoCheio = vendoTudo && f.ano < new Date().getFullYear();
  const metaDe = metaDoAnoCheio ? 1 : f.mesDe;
  const metaAte = metaDoAnoCheio ? 12 : f.mesAte;

  // Escolher o gráfico padrão salva a preferência e aplica na hora à tela,
  // em vez de só valer no próximo carregamento.
  const aplicarGraficoPadrao = (valor) => {
    definirGraficoPadrao(valor);
    f.setTipo(valor);
  };

  // Restaurar padrão também reflete o gráfico na tela na hora
  const restaurarConfig = () => {
    restaurarPadrao();
    f.setTipo(CONFIG_PADRAO.graficoPadrao);
  };

  const vm = useMemo(
    () =>
      construirVisualizacao({
        comparar: f.comparar,
        comparativo: dados.comparativo,
        vendasFiltradas: dados.vendas,
        resumo: dados.resumo,
        resumoAnterior: dados.resumoAnterior,
        ano: f.ano,
        mostrarMedia: f.mostrarMedia,
        // A meta no gráfico só faz sentido no modo único (meta do ano exibido).
        meta: f.comparar ? "" : (metas.emTela ?? ""),
        metasMensais: f.comparar ? null : metas.mensais,
        mesDe: metaDe,
        mesAte: metaAte,
        projecao: dados.projecao,
        tipo: f.tipo,
        edicaoMeta: f.comparar || !temAno ? null : metas.edicao,
      }),
    [
      f.comparar,
      dados.comparativo,
      dados.vendas,
      dados.resumo,
      dados.resumoAnterior,
      f.ano,
      f.mostrarMedia,
      metas.emTela,
      metas.mensais,
      metaDe,
      metaAte,
      dados.projecao,
      f.tipo,
      metas.edicao,
      temAno,
    ]
  );

  // A personalização (ordem/visibilidade) só se aplica aos cards do modo único;
  // no comparativo os cards são dinâmicos (um total por ano).
  const cardsVisiveis = useMemo(
    () => (f.comparar ? vm.cards : aplicarConfigCards(vm.cards, config)),
    [vm.cards, config, f.comparar]
  );

  const semDadosNoSistema = periodos.periodos.length === 0;

  // Devolve o intervalo de meses a tudo que o ano selecionado tem.
  const limparPeriodo = () => {
    if (f.mesesDisponiveis.length === 0) return;
    f.setMesInicial(primeiroMes);
    f.setMesFinal(ultimoMes);
  };

  // Drill-down: clicar num mês do gráfico (modo único) abre os registros
  // daquele mês na tela de gerenciamento, já filtrados.
  const aoSelecionarMes = (indice) => {
    const mes = vm.dadosGrafico.meses[indice];
    const temVenda = dados.vendas.some((v) => v.mes === mes);
    if (temVenda) navigate(`/gerenciar?ano=${f.ano}&mes=${mes}`);
  };

  // Chave que reinicia a animação ao trocar tipo de visualização / ano / comparação
  const chaveGrafico = f.comparar
    ? `cmp-${f.anosComparacao.join("_")}-${f.tipo}`
    : `${f.ano}-${f.tipo}`;

  return (
    <>
      <DashboardToolbar
        f={f}
        atualizadoEm={dados.atualizadoEm}
        autoRefresh={autoRefresh}
        onAutoRefreshChange={setAutoRefresh}
        onAtualizar={atualizar}
        onPersonalizar={() => setConfigAberta(true)}
        onMetasMensais={temAno ? () => setMetasMensaisAberto(true) : null}
      />

      {!f.comparar && !semDadosNoSistema && (
        <AtalhosPeriodo f={f} periodos={periodos.periodos} />
      )}

      {dados.carregando ? (
        <SkeletonCards />
      ) : (
        // Com erro não há números: cards zerados pareceriam falta de vendas.
        !dados.erro && <SummaryCards cards={cardsVisiveis} />
      )}

      <section className="painel">
        <Filters
          visualizacao={{
            tipo: f.tipo,
            onTipoChange: f.setTipo,
            comparar: f.comparar,
            onCompararChange: f.alternarComparar,
          }}
          anos={f.anosComparaveis}
          unico={{
            mostrarMedia: f.mostrarMedia,
            onMostrarMediaChange: f.setMostrarMedia,
          }}
          comparacao={{
            anos: f.anosComparacao,
            onToggle: f.alternarAnoComparacao,
          }}
        />

        {!dados.carregando && !semDadosNoSistema && (
          <ChipsFiltro
            comparar={f.comparar}
            ano={f.ano}
            mesDe={f.mesDe}
            mesAte={f.mesAte}
            mesesDisponiveis={f.mesesDisponiveis}
            anosComparacao={f.anosComparacao}
            mostrarMedia={f.mostrarMedia}
            onLimparPeriodo={limparPeriodo}
            onLimparMedia={() => f.setMostrarMedia(false)}
            onSairDoComparativo={() => f.alternarComparar(false)}
          />
        )}

        <AreaVisualizacao
          vm={vm}
          tipo={f.tipo}
          chave={chaveGrafico}
          carregando={dados.carregando}
          erro={dados.erro}
          semDadosNoSistema={semDadosNoSistema}
          semAnos={f.comparar && f.anosComparacao.length === 0}
          // Só faz sentido oferecer "ver o ano inteiro" quando o recorte atual
          // de fato esconde alguma coisa.
          podeLimparPeriodo={
            !f.comparar && f.mesesDisponiveis.length > 0 && !vendoTudo
          }
          onRecarregar={atualizar}
          onAdicionar={() => navigate("/gerenciar")}
          onLimparPeriodo={limparPeriodo}
          onSelecionarPonto={
            f.comparar || f.tipo === "pie" || !temAno
              ? undefined
              : aoSelecionarMes
          }
        />
      </section>

      <Modal
        aberto={configAberta}
        onFechar={() => setConfigAberta(false)}
      >
        <DashboardSettings
          graficoPadrao={config.graficoPadrao}
          onGraficoPadraoChange={aplicarGraficoPadrao}
          onRestaurar={restaurarConfig}
          onFechar={() => setConfigAberta(false)}
        />
      </Modal>

      <Modal
        aberto={metasMensaisAberto}
        onFechar={() => setMetasMensaisAberto(false)}
      >
        <MetasMensaisEditor
          ano={f.ano}
          mensais={metas.documentos}
          onSalvar={async (alteracoes) => {
            const resultado = await metas.salvarMensais(alteracoes);
            if (resultado.ok) setMetasMensaisAberto(false);
            return resultado;
          }}
          salvando={metas.salvando}
          onCancelar={() => setMetasMensaisAberto(false)}
          metaAnual={metas.anual}
          metasAnoAnterior={dados.metasAnoAnterior}
          realizadoAnterior={dados.realizadoAnoAnterior}
        />
      </Modal>
    </>
  );
}

export default Dashboard;

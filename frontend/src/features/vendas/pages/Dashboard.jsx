import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CONFIG_PADRAO, INTERVALO_AUTO_REFRESH } from "@/config/constants";
import { useDashboardConfig } from "@/context/dashboardConfig";
import { useResumo } from "@/features/vendas/hooks/useResumo";
import { usePeriodos } from "@/features/vendas/hooks/usePeriodos";
import { useComparativo } from "@/features/vendas/hooks/useComparativo";
import { useFiltrosVendas } from "@/features/vendas/hooks/useFiltrosVendas";
import { useMetasAno } from "@/features/metas/hooks/useMetasAno";
import { useMetasMutations } from "@/features/metas/hooks/useMetasMutations";
import { useToast } from "@/context/toast";
import {
  aplicarConfigCards,
  construirVisualizacao,
} from "@/features/vendas/utils/viewModel";
import { montarAtalhos } from "@/features/vendas/utils/atalhos";
import { calcularProjecao } from "@/features/vendas/utils/indicadores";
import {
  formatarDataHora,
  formatarEntradaMoeda,
  formatarReal,
  parseMoeda,
  rotuloAno,
} from "@/features/vendas/utils/vendas";
import Filters from "@/features/vendas/components/Filters";
import PeriodoSelector from "@/features/vendas/components/PeriodoSelector";
import EmptyState from "@/features/vendas/components/EmptyState";
import ChipsFiltro from "@/features/vendas/components/ChipsFiltro";
import DashboardSettings from "@/features/vendas/components/DashboardSettings";
import MetasMensaisEditor from "@/features/metas/components/MetasMensaisEditor";
import SummaryCards from "@/components/SummaryCards";
import Icone from "@/components/Icone";
import MenuAcoes from "@/components/MenuAcoes";
import TabelaDados from "@/components/TabelaDados";
import Modal from "@/components/Modal";
import { SkeletonCards, SkeletonChart } from "@/components/Skeleton";

// O Chart.js responde por boa parte do bundle e só é necessário quando há um
// gráfico em tela — no modo "lista" não é carregado nunca. Carregar sob
// demanda tira esse peso do primeiro carregamento.
const SalesChart = lazy(() => import("@/features/vendas/components/SalesChart"));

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
 * Página de análise (rota /): cards, filtros e visualização das vendas
 * agregadas. O tipo de visualização inclui os gráficos (barra/linha/rosca)
 * e o modo "lista", que troca o gráfico pela tabela detalhada no mesmo lugar.
 */
function Dashboard() {
  const navigate = useNavigate();
  const { mostrarToast } = useToast();
  const { config, definirGraficoPadrao, restaurarPadrao } = useDashboardConfig();
  const [configAberta, setConfigAberta] = useState(false);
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

  // Resumo do recorte em tela — o servidor devolve só os meses do intervalo
  // selecionado, em vez de todos os anos para o navegador filtrar depois.
  const atual = useResumo(f.ano, f.mesDe, f.mesAte, { intervalo });

  // Mesmo recorte de meses no ano anterior, para a variação YoY dos cards.
  const anterior = useResumo(f.anoAnterior, f.mesDe, f.mesAte, { intervalo });
  const resumoAnterior = anterior.vendas.length > 0 ? anterior.resumo : null;

  // Comparativo entre anos: buscado no servidor (agregação + variação YoY),
  // só quando o modo comparativo está ativo.
  const cmp = useComparativo(f.anosComparacao, f.comparar, { intervalo });

  // Estados de carregamento/erro combinados: no modo comparativo, dependem
  // também da requisição do comparativo.
  const carregandoView =
    periodos.carregando || atual.carregando || (f.comparar && cmp.carregando);
  const erroView = periodos.erro || atual.erro || (f.comparar ? cmp.erro : null);

  // Recarrega o que está em tela (períodos e resumo sempre; comparativo
  // quando ativo). O resumo do ano anterior acompanha, para o selo de
  // variação dos cards não ficar defasado em relação ao valor principal.
  const recarregarTudo = () => {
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

  // Metas persistidas do ano selecionado (anual + mensais). `metaInput` é o
  // valor editável (string) do campo anual; espelha o servidor e é confirmado
  // ao sair do campo (blur/Enter), quando persistimos via mutação.
  const metasAno = useMetasAno(f.ano);
  const { salvarMetaAnual, salvarMetasMensais, salvando: salvandoMeta } =
    useMetasMutations();
  const [metaInput, setMetaInput] = useState("");
  const [editandoMeta, setEditandoMeta] = useState(false);
  const [metasMensaisAberto, setMetasMensaisAberto] = useState(false);

  // Valor salvo da meta anual, como número (null = sem meta).
  const metaSalva = metasAno.anual?.valor ?? null;

  // Sai do modo de edição e volta o campo para o que está salvo.
  const descartarEdicaoMeta = useCallback(() => {
    setMetaInput(metaSalva == null ? "" : formatarEntradaMoeda(metaSalva));
    setEditandoMeta(false);
  }, [metaSalva]);

  // Trocar de ano (ou receber um valor novo do servidor) recarrega o campo.
  useEffect(() => {
    descartarEdicaoMeta();
  }, [descartarEdicaoMeta, f.ano]);

  const comitarMeta = async () => {
    const digitada = parseMoeda(metaInput);
    const desejada = digitada != null && digitada > 0 ? digitada : null;

    setEditandoMeta(false);

    // Sem mudança em relação ao que já está salvo: não faz nada. A comparação
    // é numérica porque "45000", "45.000,00" e "45000,00" são a mesma meta.
    if (desejada === metaSalva) return;

    const r = await salvarMetaAnual(f.ano, desejada, metasAno.anual);
    if (!r.ok) {
      mostrarToast(r.erro || "Não foi possível salvar a meta.", {
        tipo: "erro",
        duracao: 5000,
      });
      descartarEdicaoMeta();
      return;
    }
    if (r.vazio) return;
    if (r.removida) {
      mostrarToast("Meta removida.");
      return;
    }
    // As mensais não acompanham a anual sozinhas: avisa quando deixam de bater.
    const somaMensais = [...mapaMetasMensais.values()].reduce((s, v) => s + v, 0);
    const difere =
      somaMensais > 0 &&
      Math.round(somaMensais * 100) !== Math.round(desejada * 100);
    if (difere) {
      mostrarToast(
        `Meta salva! A soma das metas mensais (${formatarReal(somaMensais)}) é diferente da anual.`,
        { tipo: "info", duracao: 6000 }
      );
    } else {
      mostrarToast("Meta salva!");
    }
  };

  // O que o card "% da Meta" precisa para virar um campo editável. Enquanto a
  // edição está aberta, o gráfico e a barra de progresso acompanham o que
  // está sendo digitado — o efeito da meta aparece antes de confirmar.
  const metaDigitada = parseMoeda(metaInput);
  const metaEmTela = editandoMeta
    ? metaDigitada != null && metaDigitada > 0
      ? metaDigitada
      : null
    : metaSalva;

  const edicaoMeta = useMemo(
    () => ({
      editando: editandoMeta,
      texto: metaInput,
      salvando: salvandoMeta,
      onTextoChange: setMetaInput,
      onAbrir: () => setEditandoMeta(true),
      onConfirmar: comitarMeta,
      onCancelar: descartarEdicaoMeta,
    }),
    // `comitarMeta` é recriada a cada render; incluí-la aqui anularia o memo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editandoMeta, metaInput, salvandoMeta, descartarEdicaoMeta]
  );

  // Map<mes, valor> das metas mensais, para a linha de alvo e as colunas da
  // tabela (o view-model não precisa conhecer o formato do documento de meta).
  const mapaMetasMensais = useMemo(
    () => new Map([...metasAno.mensais].map(([mes, m]) => [mes, m.valor])),
    [metasAno.mensais]
  );

  // Metas do ano anterior: base de uma das ações rápidas do editor, então só são
  // buscadas com ele aberto.
  const metasAnoAnterior = useMetasAno(metasMensaisAberto ? f.anoAnterior : null);

  // Ano atual e anterior INTEIROS (1 a 12), e não o recorte em tela: a projeção
  // não pode mudar com o filtro, e a sugestão de metas preenche os doze meses.
  const anoCompleto = useResumo(f.comparar ? null : f.ano, 1, 12, { intervalo });
  const anoAnteriorCompleto = useResumo(
    !f.comparar || metasMensaisAberto ? f.anoAnterior : null,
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

  // Um ano encerrado visto por inteiro responde pela meta anual cheia, mesmo que
  // faltem lançamentos em alguns meses. Nos demais casos, valem os meses em tela.
  const vendoTudo =
    f.mesDe === f.mesesDisponiveis[0] &&
    f.mesAte === f.mesesDisponiveis[f.mesesDisponiveis.length - 1];
  const metaDoAnoCheio = vendoTudo && f.ano < new Date().getFullYear();
  const metaDe = metaDoAnoCheio ? 1 : f.mesDe;
  const metaAte = metaDoAnoCheio ? 12 : f.mesAte;

  const salvarMetasMensaisView = async (alteracoes) => {
    const r = await salvarMetasMensais(alteracoes);
    if (!r.ok) {
      mostrarToast(r.erro || "Não foi possível salvar as metas.", {
        tipo: "erro",
        duracao: 5000,
      });
      return;
    }
    setMetasMensaisAberto(false);
    mostrarToast(
      r.vazio ? "Nenhuma alteração nas metas." : "Metas mensais salvas!"
    );
  };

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
        comparativo: cmp.comparativo,
        vendasFiltradas: atual.vendas,
        resumo: atual.resumo,
        resumoAnterior,
        ano: f.ano,
        mostrarMedia: f.mostrarMedia,
        // A meta no gráfico só faz sentido no modo único (meta do ano exibido).
        meta: f.comparar ? "" : (metaEmTela ?? ""),
        metasMensais: f.comparar ? null : mapaMetasMensais,
        mesDe: metaDe,
        mesAte: metaAte,
        projecao,
        tipo: f.tipo,
        edicaoMeta: f.comparar ? null : edicaoMeta,
      }),
    [
      f.comparar,
      cmp.comparativo,
      atual.vendas,
      atual.resumo,
      resumoAnterior,
      f.ano,
      f.mostrarMedia,
      metaEmTela,
      mapaMetasMensais,
      metaDe,
      metaAte,
      projecao,
      f.tipo,
      edicaoMeta,
    ]
  );

  // A personalização (ordem/visibilidade) só se aplica aos cards do modo único;
  // no comparativo os cards são dinâmicos (um total por ano).
  const cardsVisiveis = useMemo(
    () => (f.comparar ? vm.cards : aplicarConfigCards(vm.cards, config)),
    [vm.cards, config, f.comparar]
  );

  const modoLista = f.tipo === "lista";
  const semDadosNoSistema = periodos.periodos.length === 0;

  // Devolve o intervalo de meses a tudo que o ano selecionado tem.
  const limparPeriodo = () => {
    if (f.mesesDisponiveis.length === 0) return;
    f.setMesInicial(f.mesesDisponiveis[0]);
    f.setMesFinal(f.mesesDisponiveis[f.mesesDisponiveis.length - 1]);
  };

  const atalhos = f.comparar
    ? []
    : montarAtalhos({
        periodos: periodos.periodos,
        ano: f.ano,
        mesDe: f.mesDe,
        mesAte: f.mesAte,
      });
  const aplicarAtalho = (atalho) => {
    // Trocar de ano já abre todos os meses dele (ver useFiltrosVendas).
    if (atalho.ano !== f.ano) {
      f.setAno(atalho.ano);
      return;
    }
    f.setMesInicial(atalho.de);
    f.setMesFinal(atalho.ate);
  };

  const atualizadoEm = f.comparar ? cmp.atualizadoEm : atual.atualizadoEm;

  // Só faz sentido oferecer "ver o ano inteiro" quando o recorte atual de
  // fato esconde alguma coisa.
  const podeLimparPeriodo =
    !f.comparar &&
    f.mesesDisponiveis.length > 0 &&
    (f.mesDe !== f.mesesDisponiveis[0] ||
      f.mesAte !== f.mesesDisponiveis[f.mesesDisponiveis.length - 1]);

  // Contexto da toolbar: título + período legível da view atual. No modo único
  // o período não é repetido em texto — os próprios selects ao lado o mostram.
  const contexto = f.comparar
    ? {
        titulo: "Comparativo anual",
        periodo: f.anosComparacao.map(rotuloAno).join(" · "),
      }
    : { titulo: "Vendas", periodo: "" };

  // Drill-down: clicar num mês do gráfico (modo único) abre os registros
  // daquele mês na tela de gerenciamento, já filtrados.
  const aoSelecionarMes = (indice) => {
    const mes = vm.dadosGrafico.meses[indice];
    const temVenda = atual.vendas.some((v) => v.mes === mes);
    if (temVenda) navigate(`/gerenciar?ano=${f.ano}&mes=${mes}`);
  };

  // Chave que reinicia a animação ao trocar tipo de visualização / ano / comparação
  const chaveGrafico = f.comparar
    ? `cmp-${f.anosComparacao.join("_")}-${f.tipo}`
    : `${f.ano}-${f.tipo}`;

  return (
    <>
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
              onClick={recarregarTudo}
            >
              <Icone nome="atualizar" tamanho={16} /> Atualizar
            </button>
            <button
              className={`split__secundario ${autoRefresh ? "split__secundario--ativo" : ""}`}
              type="button"
              onClick={() => setAutoRefresh(!autoRefresh)}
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
                onSelecionar: () => setConfigAberta(true),
              },
              {
                id: "metas",
                rotulo: "Metas mensais",
                icone: "meta",
                onSelecionar: () => setMetasMensaisAberto(true),
              },
            ]}
          />
        </div>
      </div>

      {atalhos.length > 0 && !semDadosNoSistema && (
        <div className="atalhos" role="group" aria-label="Atalhos de período">
          {atalhos.map((atalho) => (
            <button
              key={atalho.id}
              type="button"
              className={`chip chip--pequeno ${atalho.ativo ? "chip--ativo" : ""}`}
              onClick={() => aplicarAtalho(atalho)}
              disabled={!atalho.disponivel}
              aria-pressed={atalho.ativo}
              title={atalho.dica}
            >
              {atalho.rotulo}
            </button>
          ))}
        </div>
      )}

      {carregandoView ? <SkeletonCards /> : <SummaryCards cards={cardsVisiveis} />}

      <section className="painel">
        <Filters
          visualizacao={{
            tipo: f.tipo,
            onTipoChange: f.setTipo,
            comparar: f.comparar,
            onCompararChange: f.alternarComparar,
          }}
          anos={f.anos}
          unico={{
            mostrarMedia: f.mostrarMedia,
            onMostrarMediaChange: f.setMostrarMedia,
          }}
          comparacao={{
            anos: f.anosComparacao,
            onToggle: f.alternarAnoComparacao,
          }}
        />

        {!carregandoView && !semDadosNoSistema && (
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

        <div className={`grafico ${modoLista ? "grafico--lista" : ""}`}>
          {carregandoView && <SkeletonChart />}

          {!carregandoView && erroView && (
            <div className="estado estado--erro">
              <p>
                <Icone nome="erro" tamanho={18} /> {erroView}
              </p>
              <button className="btn" type="button" onClick={recarregarTudo}>
                Tentar novamente
              </button>
            </div>
          )}

          {!carregandoView && !erroView && semDadosNoSistema && (
            <EmptyState onAdicionar={() => navigate("/gerenciar")} />
          )}

          {!carregandoView && !erroView && !semDadosNoSistema && !vm.temDados && (
            <EmptyState
              variante="periodo"
              onAdicionar={limparPeriodo}
              podeLimpar={podeLimparPeriodo}
            />
          )}

          {!carregandoView && !erroView && !semDadosNoSistema && vm.temDados && (
            <div className="grafico__anim" key={chaveGrafico}>
              {modoLista ? (
                <div className="lista-detalhe">
                  <TabelaDados
                    colunas={vm.tabela.colunas}
                    linhas={vm.tabela.linhas}
                  />
                </div>
              ) : (
                <Suspense fallback={<SkeletonChart />}>
                  <SalesChart
                    labels={vm.dadosGrafico.labels}
                    series={vm.dadosGrafico.series}
                    tipo={f.tipo}
                    linhas={vm.linhasRef}
                    titulo={vm.tituloGrafico}
                    onSelecionarPonto={
                      f.comparar || f.tipo === "pie" ? undefined : aoSelecionarMes
                    }
                  />
                </Suspense>
              )}
            </div>
          )}
        </div>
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
          mensais={metasAno.mensais}
          onSalvar={salvarMetasMensaisView}
          salvando={salvandoMeta}
          onCancelar={() => setMetasMensaisAberto(false)}
          metaAnual={metaSalva}
          metasAnoAnterior={metasAnoAnterior.mensais}
          realizadoAnterior={realizadoAnoAnterior}
        />
      </Modal>
    </>
  );
}

export default Dashboard;

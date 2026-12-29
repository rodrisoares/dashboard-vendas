import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { LIMITES_PAGINA, LIMITE_PAGINA } from "@/config/constants";
import { useMetasPorAno } from "@/features/metas/hooks/useMetasPorAno";
import { usePeriodos } from "@/features/vendas/hooks/usePeriodos";
import { useResumoPorAno } from "@/features/vendas/hooks/useResumoPorAno";
import { useVendas } from "@/features/vendas/hooks/useVendas";
import { useVendasMutations } from "@/features/vendas/hooks/useVendasMutations";
import { useToast } from "@/context/toast";
import {
  SEM_ANO,
  formatarReal,
  rotuloPeriodo,
} from "@/features/vendas/utils/vendas";
import FiltrosGestao from "@/features/vendas/components/FiltrosGestao";
import GradeAnual from "@/features/vendas/components/GradeAnual";
import ResumoFiltro from "@/features/vendas/components/ResumoFiltro";
import VendaForm from "@/features/vendas/components/VendaForm";
import VendasTable from "@/features/vendas/components/VendasTable";
import EmptyState from "@/features/vendas/components/EmptyState";
import Icone from "@/components/Icone";
import Paginacao from "@/components/Paginacao";
import Modal from "@/components/Modal";
import { SkeletonTable } from "@/components/Skeleton";

// Janela de arrependimento da exclusão: o registro some da tela na hora, mas a
// requisição só sai quando o toast expira.
const ESPERA_DESFAZER_MS = 5000;

const CAMPOS_ORDENAVEIS = ["ano", "mes", "valorVendido", "createdAt", "updatedAt"];
const VISOES = [
  { id: "lista", rotulo: "Lista", icone: "lista" },
  { id: "grade", rotulo: "Grade anual", icone: "ano" },
];
const ORDENACAO_PADRAO = { campo: "ano", ascendente: false };

// Lê um inteiro positivo da URL, até `max`; fora disso, null.
const lerInteiro = (params, chave, max = Infinity) => {
  const numero = Number(params.get(chave));
  return Number.isInteger(numero) && numero >= 1 && numero <= max ? numero : null;
};

// Lê um filtro de valor da URL; ausente, inválido ou negativo = sem filtro.
const lerNumero = (params, chave) => {
  const texto = params.get(chave);
  const numero = Number(texto);
  return texto && Number.isFinite(numero) && numero >= 0 ? numero : null;
};

/**
 * Página de gerenciamento (rota /gerenciar): lista paginada de registros
 * individuais (GET /vendas) com ordenação, e as ações de CRUD. O cadastro
 * e a edição acontecem num modal aberto pelo botão "Adicionar venda".
 *
 * A visão "Grade anual" troca a lista por anos × meses, sem os filtros dela.
 *
 * Todo o estado da view (visão, filtro, página e ordenação) fica na query string,
 * como já acontecia no dashboard: a tela sobrevive ao F5 e o link pode ser
 * compartilhado apontando exatamente para o que a pessoa está vendo.
 */
function GerenciarVendas() {
  const { mostrarToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  // ===== Estado da view, lido da URL =====
  const anoFiltro = lerInteiro(searchParams, "ano");
  const mesFiltro = lerInteiro(searchParams, "mes", 12);
  const valorMin = lerNumero(searchParams, "valorMin");
  const valorMax = lerNumero(searchParams, "valorMax");
  const filtros = { ano: anoFiltro, mes: mesFiltro, valorMin, valorMax };
  const filtroAtivo = Object.values(filtros).some((f) => f != null);

  const emGrade = searchParams.get("visao") === "grade";

  const limiteUrl = Number(searchParams.get("limite"));
  const limite = LIMITES_PAGINA.includes(limiteUrl) ? limiteUrl : LIMITE_PAGINA;

  const pagina = lerInteiro(searchParams, "pagina") ?? 1;

  const ordenacaoLista = useMemo(() => {
    const campo = searchParams.get("sort");
    const ordem = searchParams.get("order");
    return {
      campo: CAMPOS_ORDENAVEIS.includes(campo) ? campo : ORDENACAO_PADRAO.campo,
      ascendente: ordem ? ordem === "asc" : ORDENACAO_PADRAO.ascendente,
    };
  }, [searchParams]);

  // Escreve na URL preservando o que não foi mexido. `replace` porque trocar
  // de página ou de coluna não é navegação — não deve encher o histórico.
  const atualizarParams = useCallback(
    (mudancas) => {
      setSearchParams(
        (atuais) => {
          const proximos = new URLSearchParams(atuais);
          for (const [chave, valor] of Object.entries(mudancas)) {
            if (valor == null || valor === "") proximos.delete(chave);
            else proximos.set(chave, String(valor));
          }
          return proximos;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const irParaPagina = (proxima) => atualizarParams({ pagina: proxima });
  // Filtrar ou mudar o tamanho da página recomeça da primeira.
  const mudarFiltro = (mudancas) =>
    atualizarParams({ ...mudancas, pagina: null });
  const limparFiltro = () =>
    mudarFiltro({ ano: null, mes: null, valorMin: null, valorMax: null });

  const metasPorAno = useMetasPorAno();
  const resumo = useResumoPorAno();
  const { periodos } = usePeriodos();
  const anos = useMemo(
    () => periodos.map((p) => p.ano).filter((a) => a !== SEM_ANO),
    [periodos]
  );

  // Ordenação da lista: alterna asc/desc ao reclicar na mesma coluna
  const ordenarLista = (campo) => {
    const mesmaColuna = ordenacaoLista.campo === campo;
    const ascendente = mesmaColuna ? !ordenacaoLista.ascendente : true;
    atualizarParams({
      sort: campo,
      order: ascendente ? "asc" : "desc",
      pagina: null, // reordenar recomeça da primeira página
    });
  };

  // ===== Exclusões aguardando a janela de "Desfazer" =====
  // Ficam escondidas da tabela, mas ainda existem no servidor: nada foi
  // enviado ainda.
  const [pendentes, setPendentes] = useState([]);

  // Ids marcados pelas caixas de seleção da tabela.
  const [selecionados, setSelecionados] = useState([]);

  const { salvar, excluir, excluirLote, salvando, excluindoId, excluindoLote } =
    useVendasMutations();

  const {
    vendas,
    paginacao,
    valorTotal,
    valorMedio,
    totaisPorAno,
    carregando: carregandoLista,
    erro: erroLista,
  } = useVendas({
    page: pagina,
    limit: limite,
    sort: ordenacaoLista.campo,
    order: ordenacaoLista.ascendente ? "asc" : "desc",
    ano: anoFiltro,
    mes: mesFiltro,
    valorMin,
    valorMax,
  });

  const vendasVisiveis = useMemo(
    () => vendas.filter((v) => !pendentes.includes(v._id)),
    [vendas, pendentes]
  );

  const [modalAberto, setModalAberto] = useState(false);
  const [vendaEmEdicao, setVendaEmEdicao] = useState(null);

  // Mês escolhido na grade; null = o formulário abre no mês atual.
  const [periodoInicial, setPeriodoInicial] = useState(null);

  const abrirCriacao = (periodo = null) => {
    setPeriodoInicial(periodo);
    setVendaEmEdicao(null);
    setModalAberto(true);
  };

  const abrirEdicao = (venda) => {
    setVendaEmEdicao(venda);
    setModalAberto(true);
  };

  const fecharModal = () => {
    setModalAberto(false);
    setVendaEmEdicao(null);
  };

  // Corrige a página se ela ficar além do total (ex.: após excluir)
  useEffect(() => {
    if (paginacao && pagina > paginacao.totalPaginas && paginacao.totalPaginas >= 1) {
      atualizarParams({ pagina: paginacao.totalPaginas });
    }
  }, [paginacao, pagina, atualizarParams]);

  // Devolve { ok, campos }: o formulário segue para o próximo ou marca o que foi
  // recusado.
  const salvarVenda = async (dados, { continuar = false } = {}) => {
    const editando = Boolean(vendaEmEdicao);
    const { ok, erro: erroSalvar, campos } = await salvar(
      dados,
      vendaEmEdicao?._id,
      vendaEmEdicao
    );
    if (ok) {
      if (!continuar) fecharModal();
      mostrarToast(
        editando
          ? "Venda atualizada com sucesso!"
          : "Venda adicionada com sucesso!"
      );
    } else {
      mostrarToast(erroSalvar || "Não foi possível salvar a venda.", {
        tipo: "erro",
        duracao: 5000,
      });
    }
    return { ok, campos };
  };

  const liberarPendente = (id) =>
    setPendentes((atuais) => atuais.filter((x) => x !== id));

  /**
   * Exclusão com arrependimento: esconde a linha, mostra o toast com
   * "Desfazer" e só dispara o DELETE quando o toast expira. Desfazer cancela
   * antes de qualquer coisa chegar ao servidor — não há registro removido e
   * recriado, nem id novo, nem risco de a recriação falhar.
   */
  const excluirComDesfazer = (venda) => {
    setPendentes((atuais) => [...atuais, venda._id]);
    // Fora da seleção: senão um "Excluir selecionados" a levaria junto, mesmo que
    // esta exclusão fosse desfeita.
    setSelecionados((atuais) => atuais.filter((id) => id !== venda._id));

    mostrarToast(`Venda de ${rotuloPeriodo(venda)} excluída.`, {
      tipo: "info",
      duracao: ESPERA_DESFAZER_MS,
      acao: {
        rotulo: "Desfazer",
        onAcao: () => liberarPendente(venda._id),
      },
      onExpirar: async () => {
        const { ok, erro } = await excluir(venda._id);
        liberarPendente(venda._id);
        if (!ok) {
          mostrarToast(erro || "Não foi possível excluir a venda.", {
            tipo: "erro",
            duracao: 5000,
          });
        }
      },
    });
  };

  // ===== Seleção múltipla =====
  const alternarSelecao = (id) =>
    setSelecionados((atuais) =>
      atuais.includes(id) ? atuais.filter((x) => x !== id) : [...atuais, id]
    );

  const alternarTodos = (linhas) => {
    const ids = linhas.map((l) => l._id);
    const todosMarcados = ids.every((id) => selecionados.includes(id));
    setSelecionados(todosMarcados ? [] : ids);
  };

  // A seleção fala de linhas que estão em tela; mudar de página, de ordenação
  // ou de filtro troca essas linhas e tornaria a seleção invisível — e uma
  // exclusão em lote sobre registros que o usuário não está mais vendo é
  // exatamente o tipo de surpresa a evitar.
  useEffect(() => {
    setSelecionados([]);
  }, [emGrade, pagina, limite, ordenacaoLista, anoFiltro, mesFiltro, valorMin, valorMax]);

  /**
   * Exclusão em lote, com a mesma janela de arrependimento da exclusão
   * individual: as linhas somem, e o DELETE (um só, para todos os ids) sai
   * quando o toast expira.
   */
  const excluirSelecionadosComDesfazer = () => {
    const ids = [...selecionados];
    if (ids.length === 0) return;

    setPendentes((atuais) => [...atuais, ...ids]);
    setSelecionados([]);

    const liberar = () =>
      setPendentes((atuais) => atuais.filter((x) => !ids.includes(x)));

    mostrarToast(
      `${ids.length} venda${ids.length > 1 ? "s" : ""} excluída${ids.length > 1 ? "s" : ""}.`,
      {
        tipo: "info",
        duracao: ESPERA_DESFAZER_MS,
        acao: { rotulo: "Desfazer", onAcao: liberar },
        onExpirar: async () => {
          const { ok, erro } = await excluirLote(ids);
          liberar();
          if (!ok) {
            mostrarToast(erro || "Não foi possível excluir as vendas.", {
              tipo: "erro",
              duracao: 5000,
            });
          }
        },
      }
    );
  };

  // Sair desta tela durante a janela de espera NÃO cancela a exclusão: o
  // ToastProvider fica na raiz da aplicação e não desmonta ao trocar de rota,
  // então o timer continua e o DELETE sai normalmente.
  //
  // Fechar a aba ou recarregar dentro dos 5 segundos, esse sim, descarta a
  // exclusão — e é o lado seguro de falhar: o registro continua existindo,
  // em vez de sumir sem o usuário poder desfazer.

  // Não há nenhuma venda no sistema (não só a página atual vazia).
  const semRegistros =
    !carregandoLista &&
    !erroLista &&
    (paginacao ? paginacao.total === 0 : vendas.length === 0);

  return (
    <section className="painel gestao">
      <div className="gestao__topo">
        <h2 className="gestao__titulo">Gerenciar vendas</h2>
        <div className="gestao__acoes">
          <div className="segmentado" role="group" aria-label="Visão das vendas">
            {VISOES.map(({ id, rotulo, icone }) => {
              const ativa = emGrade === (id === "grade");
              return (
                <button
                  key={id}
                  type="button"
                  className={`segmentado__opcao ${ativa ? "segmentado__opcao--ativa" : ""}`}
                  onClick={() =>
                    atualizarParams({ visao: id === "grade" ? id : null })
                  }
                  aria-pressed={ativa}
                >
                  <Icone nome={icone} tamanho={15} /> {rotulo}
                </button>
              );
            })}
          </div>
          <button
            className="btn btn--primaria gestao__adicionar"
            type="button"
            onClick={() => abrirCriacao()}
          >
            <Icone nome="adicionar" tamanho={16} /> Adicionar venda
          </button>
        </div>
      </div>

      {emGrade ? (
        <GradeAnual
          resumoPorAno={resumo.porAno}
          metasPorAno={metasPorAno}
          carregando={resumo.carregando}
          erro={resumo.erro}
          onAdicionar={abrirCriacao}
          onVerMes={({ mes, ano }) =>
            mudarFiltro({ visao: null, ano, mes, valorMin: null, valorMax: null })
          }
        />
      ) : (
        <>
          {(filtroAtivo || !semRegistros) && (
            <FiltrosGestao
              filtros={filtros}
              anos={anos}
              onMudar={mudarFiltro}
              onLimpar={limparFiltro}
              ativo={filtroAtivo}
            />
          )}
          {filtroAtivo && (
            <ResumoFiltro
              filtros={filtros}
              onMudar={mudarFiltro}
              quantidade={paginacao?.total ?? 0}
              valorTotal={valorTotal}
              valorMedio={valorMedio}
            />
          )}

          {erroLista && (
            <p className="estado estado--erro">
              <Icone nome="erro" tamanho={18} /> {erroLista}
            </p>
          )}
          {!erroLista && carregandoLista && vendas.length === 0 && (
            <SkeletonTable colunas={5} />
          )}
          {semRegistros &&
            (filtroAtivo ? (
              <p className="estado estado--tabela">
                Nenhuma venda encontrada com estes filtros.
              </p>
            ) : (
              <EmptyState onAdicionar={() => abrirCriacao()} />
            ))}
          {!erroLista && !semRegistros && (vendas.length > 0 || !carregandoLista) && (
            <>
              {selecionados.length > 0 && (
                <div className="barra-selecao" role="status">
                  <span>
                    {selecionados.length} registro
                    {selecionados.length > 1 ? "s" : ""} selecionado
                    {selecionados.length > 1 ? "s" : ""}
                  </span>
                  <div className="barra-selecao__acoes">
                    <button
                      className="btn btn--pequeno"
                      type="button"
                      onClick={() => setSelecionados([])}
                    >
                      Limpar seleção
                    </button>
                    <button
                      className="btn btn--pequeno btn--perigo"
                      type="button"
                      onClick={excluirSelecionadosComDesfazer}
                      disabled={excluindoLote}
                    >
                      <Icone nome="excluir" tamanho={15} /> Excluir selecionados
                    </button>
                  </div>
                </div>
              )}

              <VendasTable
                vendas={vendasVisiveis}
                onEditar={abrirEdicao}
                onExcluir={excluirComDesfazer}
                excluindoId={excluindoId}
                ordenacao={ordenacaoLista}
                onOrdenar={ordenarLista}
                metasPorAno={metasPorAno}
                resumoPorAno={resumo.porAno}
                totaisPorAno={totaisPorAno}
                selecao={{
                  ids: selecionados,
                  onAlternar: alternarSelecao,
                  onAlternarTodos: alternarTodos,
                }}
              />
              <div className="gestao__rodape">
                {/* Com filtro, o total já está no resumo acima da lista. */}
                <p className="gestao__contagem">
                  {paginacao?.total ?? vendas.length} registro(s)
                  {!filtroAtivo && valorTotal != null && (
                    <>
                      {" · "}Total geral: <strong>{formatarReal(valorTotal)}</strong>
                    </>
                  )}
                </p>
                {/* O invólucro segura o centro mesmo quando há uma página só. */}
                <div>
                  <Paginacao
                    paginacao={paginacao}
                    onAnterior={() => irParaPagina(Math.max(1, pagina - 1))}
                    onProxima={() =>
                      irParaPagina(
                        paginacao ? Math.min(paginacao.totalPaginas, pagina + 1) : pagina
                      )
                    }
                  />
                </div>
                <label className="gestao__limite">
                  Itens por página
                  <select
                    value={limite}
                    onChange={(e) => mudarFiltro({ limite: e.target.value })}
                  >
                    {LIMITES_PAGINA.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          )}
        </>
      )}

      <Modal
        aberto={modalAberto}
        onFechar={fecharModal}
      >
        <VendaForm
          vendaInicial={vendaEmEdicao}
          periodoInicial={periodoInicial}
          onSalvar={salvarVenda}
          onCancelar={fecharModal}
          salvando={salvando}
          onEditarExistente={setVendaEmEdicao}
        />
      </Modal>
    </section>
  );
}

export default GerenciarVendas;

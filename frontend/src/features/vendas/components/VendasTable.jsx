import Icone from "@/components/Icone";
import TabelaDados from "@/components/TabelaDados";
import {
  metaDoMes,
  situacaoDoMes,
  textoSituacao,
} from "@/features/vendas/utils/indicadores";
import {
  formatarDataHora,
  formatarDataRelativa,
  formatarPercentual,
  formatarReal,
  normalizarAno,
  rotuloAno,
  rotuloPeriodo,
} from "@/features/vendas/utils/vendas";

/**
 * Quanto o lançamento representa da meta do seu mês; "—" sem meta. A cor fala do
 * MÊS, e não do lançamento: dois lançamentos de 50% somam uma meta atingida.
 */
const SeloMeta = ({ venda, metasPorAno, resumoPorAno }) => {
  const metas = metasPorAno?.get(venda.ano);
  const meta = metaDoMes({
    mes: venda.mes,
    metaAnual: metas?.anual,
    metasMensais: metas?.mensais,
  });
  if (!(meta > 0)) return "—";

  const doMes = resumoPorAno?.get(venda.ano)?.get(venda.mes);
  const total = doMes?.total ?? venda.valorVendido;
  const situacao = situacaoDoMes({ ano: venda.ano, mes: venda.mes, total, meta });
  const percentual = (venda.valorVendido / meta) * 100;
  const descricao =
    doMes?.quantidade > 1
      ? `${textoSituacao(situacao)} (mês: ${formatarPercentual((total / meta) * 100)} em ${doMes.quantidade} lançamentos)`
      : textoSituacao(situacao);

  return (
    <span className={`selo-meta selo-meta--${situacao ?? "andamento"}`} title={descricao}>
      <span className="selo-meta__trilha" aria-hidden="true">
        <span style={{ width: `${Math.min(100, percentual)}%` }} />
      </span>
      <span>{formatarPercentual(percentual)}</span>
      <span className="sr-only">{descricao}</span>
    </span>
  );
};

/**
 * Tabela com todas as vendas cadastradas (registros individuais), com
 * ordenação por coluna, seleção múltipla e ações de editar/excluir por linha.
 * Reutiliza o mesmo componente de tabela do painel de detalhamento.
 *
 * Ordenada por período, a lista é separada por ano, com o subtotal vindo do
 * servidor: o ano pode continuar em outra página.
 *
 * @param totaisPorAno [{ ano, total, quantidade }] do filtro inteiro
 * @param resumoPorAno Map<ano, Map<mes, { total, quantidade }>>
 * @param metasPorAno Map<ano, { anual, mensais }> para a coluna "% da meta"
 */
const VendasTable = ({
  vendas,
  onEditar,
  onExcluir,
  excluindoId,
  ordenacao,
  onOrdenar,
  selecao,
  metasPorAno,
  resumoPorAno,
  totaisPorAno = [],
}) => {
  if (vendas.length === 0) {
    // Só chega aqui com a página toda aguardando exclusão: sem nenhuma venda no
    // filtro, quem responde é a página.
    return (
      <p className="estado estado--tabela">
        Todos os registros desta página foram excluídos.
      </p>
    );
  }

  const totalDoAno = (ano) =>
    totaisPorAno.find((t) => normalizarAno(t.ano) === ano);

  const colunas = [
    {
      // Ordenar por "ano" já desempata pelo mês no servidor.
      chave: "ano",
      rotulo: "Período",
      formato: (_, venda) => rotuloPeriodo(venda),
      grupo: (ano) => {
        const quantidade = totalDoAno(ano)?.quantidade;
        return (
          <>
            {rotuloAno(ano)}
            {quantidade != null && (
              <span className="tabela__grupo-info"> · {quantidade} registro(s)</span>
            )}
          </>
        );
      },
    },
    {
      chave: "valorVendido",
      rotulo: "Valor",
      alinhamento: "right",
      // Soma exibida no rodapé: o total da página estava sempre a uma conta
      // de cabeça de distância.
      total: "soma",
      formato: (v) => formatarReal(v),
      grupo: (ano) => {
        const total = totalDoAno(ano)?.total;
        return total != null && formatarReal(total);
      },
    },
    {
      chave: "percentualMeta",
      rotulo: "% da meta",
      alinhamento: "right",
      ordenavel: false,
      formato: (_, venda) => (
        <SeloMeta
          venda={venda}
          metasPorAno={metasPorAno}
          resumoPorAno={resumoPorAno}
        />
      ),
    },
    {
      chave: "updatedAt",
      rotulo: "Última alteração",
      alinhamento: "right",
      formato: (v) => (
        <time dateTime={v} title={formatarDataHora(v)}>
          {formatarDataRelativa(v)}
        </time>
      ),
    },
    {
      chave: "acoes",
      rotulo: "Ações",
      alinhamento: "right",
      ordenavel: false,
      formato: (_, venda) => (
        <div className="tabela__acoes">
          <button
            className="btn-icone"
            type="button"
            onClick={() => onEditar(venda)}
            disabled={excluindoId === venda._id}
            title="Editar"
          >
            <Icone nome="editar" tamanho={16} rotulo="Editar venda" />
          </button>
          <button
            className="btn-icone btn-icone--perigo"
            type="button"
            onClick={() => onExcluir(venda)}
            disabled={excluindoId === venda._id}
            title="Excluir"
          >
            <Icone nome="excluir" tamanho={16} rotulo="Excluir venda" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <TabelaDados
      className="tabela--vendas"
      agruparPor={
        ordenacao?.campo === "ano" ? (venda) => normalizarAno(venda.ano) : undefined
      }
      colunas={colunas}
      linhas={vendas}
      ordenacao={ordenacao}
      onOrdenar={onOrdenar}
      selecao={selecao}
      rotuloTotal="Total da página"
    />
  );
};

export default VendasTable;

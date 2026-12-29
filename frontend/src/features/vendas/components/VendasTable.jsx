import Icone from "@/components/Icone";
import TabelaDados from "@/components/TabelaDados";
import { metaDoMes } from "@/features/vendas/utils/indicadores";
import {
  NOMES_MESES,
  formatarDataHora,
  formatarPercentual,
  formatarReal,
  rotuloAno,
} from "@/features/vendas/utils/vendas";

// Quanto o lançamento representa da meta do seu mês; "—" sem meta.
const percentualDaMeta = (venda, metasPorAno) => {
  const metas = metasPorAno?.get(venda.ano);
  const meta = metaDoMes({
    mes: venda.mes,
    metaAnual: metas?.anual,
    metasMensais: metas?.mensais,
  });
  return meta > 0 ? formatarPercentual((venda.valorVendido / meta) * 100) : "—";
};

/**
 * Tabela com todas as vendas cadastradas (registros individuais), com
 * ordenação por coluna, seleção múltipla e ações de editar/excluir por linha.
 * Reutiliza o mesmo componente de tabela do painel de detalhamento.
 *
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
}) => {
  if (vendas.length === 0) {
    return (
      <p className="estado estado--tabela">Nenhuma venda cadastrada ainda.</p>
    );
  }

  const colunas = [
    { chave: "mes", rotulo: "Mês", formato: (v) => NOMES_MESES[v] ?? v },
    { chave: "ano", rotulo: "Ano", formato: (v) => rotuloAno(v) },
    {
      chave: "valorVendido",
      rotulo: "Valor",
      alinhamento: "right",
      // Soma exibida no rodapé: o total da página estava sempre a uma conta
      // de cabeça de distância.
      total: "soma",
      formato: (v) => formatarReal(v),
    },
    {
      chave: "percentualMeta",
      rotulo: "% da meta",
      alinhamento: "right",
      ordenavel: false,
      formato: (_, venda) => percentualDaMeta(venda, metasPorAno),
    },
    {
      chave: "updatedAt",
      rotulo: "Última alteração",
      alinhamento: "right",
      formato: (v) => formatarDataHora(v),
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

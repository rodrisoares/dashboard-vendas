import { useMemo } from "react";
import EmptyState from "@/features/vendas/components/EmptyState";
import Icone from "@/components/Icone";
import { SkeletonTable } from "@/components/Skeleton";
import { montarGrade } from "@/features/vendas/utils/grade";
import { textoSituacao } from "@/features/vendas/utils/indicadores";
import {
  NOMES_MESES,
  SEM_ANO,
  formatarPercentual,
  formatarReal,
  formatarRealCompacto,
  rotuloAno,
} from "@/features/vendas/utils/vendas";

const descreverMes = (ano, { mes, total, quantidade, meta, situacao }) =>
  [
    `${NOMES_MESES[mes]} ${rotuloAno(ano)}: ${formatarReal(total)}`,
    quantidade > 1 && `${quantidade} lançamentos`,
    meta > 0 && `${formatarPercentual((total / meta) * 100)} da meta`,
    meta > 0 && textoSituacao(situacao),
  ]
    .filter(Boolean)
    .join(" · ");

const Celula = ({ ano, dados, onAdicionar, onVerMes }) => {
  const { mes, total, meta, situacao, pendente } = dados;

  // Sem ano, não há como filtrar a lista nem cadastrar: só leitura.
  if (ano === SEM_ANO) return total != null ? formatarRealCompacto(total) : "—";

  if (total == null) {
    const rotulo = `Adicionar venda de ${NOMES_MESES[mes]} ${ano}${
      pendente ? " (sem lançamento)" : ""
    }`;
    return (
      <button
        type="button"
        className={`grade__celula grade__celula--vazia ${
          pendente ? "grade__celula--pendente" : ""
        }`}
        onClick={() => onAdicionar({ mes, ano })}
        title={rotulo}
      >
        <Icone nome="adicionar" tamanho={14} rotulo={rotulo} />
      </button>
    );
  }

  const descricao = descreverMes(ano, dados);
  const classe = meta > 0 ? `grade__celula--${situacao ?? "andamento"}` : "";
  return (
    <button
      type="button"
      className={`grade__celula ${classe}`}
      onClick={() => onVerMes({ mes, ano })}
      title={descricao}
      aria-label={`${descricao}. Ver lançamentos`}
    >
      {formatarRealCompacto(total)}
    </button>
  );
};

/**
 * Visão alternativa da gestão: anos nas linhas, meses nas colunas. Mostra de uma
 * vez os meses sem lançamento; clicar num deles abre o cadastro já preenchido, e
 * clicar num mês lançado leva à lista filtrada por ele.
 */
const GradeAnual = ({
  resumoPorAno,
  metasPorAno,
  carregando,
  erro,
  onAdicionar,
  onVerMes,
}) => {
  const { linhas, pendentes } = useMemo(
    () => montarGrade({ resumoPorAno, metasPorAno }),
    [resumoPorAno, metasPorAno]
  );

  if (erro) {
    return (
      <p className="estado estado--erro">
        <Icone nome="erro" tamanho={18} /> {erro}
      </p>
    );
  }
  if (carregando) return <SkeletonTable colunas={8} />;
  if (linhas.length === 0) return <EmptyState onAdicionar={() => onAdicionar()} />;

  return (
    <>
      <div className="grade__resumo">
        <p>
          {pendentes === 0
            ? "Nenhum mês encerrado está sem lançamento."
            : pendentes === 1
              ? "1 mês encerrado está sem lançamento."
              : `${pendentes} meses encerrados estão sem lançamento.`}
        </p>
        <ul className="grade__legenda">
          <li className="grade__celula--atingida">Meta atingida</li>
          <li className="grade__celula--abaixo">Abaixo da meta</li>
          <li className="grade__celula--andamento">Em andamento</li>
          <li className="grade__celula--pendente">Sem lançamento</li>
        </ul>
      </div>
      <div className="grade-wrap">
        <table className="grade">
          <thead>
            <tr>
              <th scope="col">Ano</th>
              {linhas[0].meses.map(({ mes }) => (
                <th key={mes} scope="col">
                  {NOMES_MESES[mes]}
                </th>
              ))}
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map(({ ano, meses, total }) => (
              <tr key={ano}>
                <th scope="row">{rotuloAno(ano)}</th>
                {meses.map((dados) => (
                  <td key={dados.mes}>
                    <Celula
                      ano={ano}
                      dados={dados}
                      onAdicionar={onAdicionar}
                      onVerMes={onVerMes}
                    />
                  </td>
                ))}
                <td className="grade__total" title={formatarReal(total)}>
                  {formatarRealCompacto(total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default GradeAnual;

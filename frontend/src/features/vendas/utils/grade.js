import { metaDoMes, situacaoDoMes } from "@/features/vendas/utils/indicadores";
import { somarReais } from "@/lib/dinheiro";
import { SEM_ANO } from "@/features/vendas/utils/vendas";

const MESES = Array.from({ length: 12 }, (_, i) => i + 1);

/**
 * Grade anos × meses da tela de gestão, do ano mais recente ao mais antigo.
 * Anos sem nenhuma venda entre o primeiro e o atual também entram: são lacunas.
 *
 * Um mês vazio é "pendente" quando já se encerrou e vem depois do primeiro
 * lançamento do sistema; antes dele, ou do mês atual em diante, não falta nada.
 *
 * @param resumoPorAno Map<ano, Map<mes, { total, quantidade }>>
 * @param metasPorAno  Map<ano, { anual, mensais }>
 * @returns { linhas: [{ ano, total, meses: [{ mes, total, quantidade, meta,
 *            situacao, pendente }] }], pendentes }
 */
export const montarGrade = ({ resumoPorAno, metasPorAno, hoje = new Date() }) => {
  const anos = [...resumoPorAno.keys()].filter((a) => a !== SEM_ANO);
  if (resumoPorAno.size === 0) return { linhas: [], pendentes: 0 };

  const atual = hoje.getFullYear() * 12 + hoje.getMonth() + 1;
  const primeiroAno = Math.min(...anos);
  const inicio =
    primeiroAno * 12 + Math.min(...(resumoPorAno.get(primeiroAno)?.keys() ?? []));

  const montarLinha = (ano) => {
    const doAno = resumoPorAno.get(ano);
    const metas = metasPorAno?.get(ano);
    const meses = MESES.map((mes) => {
      const lancado = doAno?.get(mes);
      const meta = metaDoMes({
        mes,
        metaAnual: metas?.anual,
        metasMensais: metas?.mensais,
      });
      const posicao = ano * 12 + mes;
      return {
        mes,
        total: lancado?.total ?? null,
        quantidade: lancado?.quantidade ?? 0,
        meta,
        situacao: situacaoDoMes({ ano, mes, total: lancado?.total, meta, hoje }),
        pendente:
          ano !== SEM_ANO && !lancado && posicao > inicio && posicao < atual,
      };
    });
    return { ano, meses, total: somarReais(meses.map((m) => m.total ?? 0)) };
  };

  const linhas = [];
  if (anos.length > 0) {
    const ultimoAno = Math.max(...anos, hoje.getFullYear());
    for (let ano = ultimoAno; ano >= primeiroAno; ano--) linhas.push(montarLinha(ano));
  }
  // Registros antigos sem ano: no fim, para não sumirem da conta.
  if (resumoPorAno.has(SEM_ANO)) linhas.push(montarLinha(SEM_ANO));

  return {
    linhas,
    pendentes: linhas.flatMap((l) => l.meses).filter((m) => m.pendente).length,
  };
};

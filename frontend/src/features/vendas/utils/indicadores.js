import { SEM_ANO } from "@/features/vendas/utils/vendas";
import { somarReais } from "@/lib/dinheiro";

/**
 * Projeção do total do ano corrente. Independe do recorte em tela: recebe as
 * vendas do ano inteiro.
 *
 * Parte do realizado nos meses ENCERRADOS (o mês em andamento está incompleto e
 * puxaria a média para baixo) e estima os meses restantes:
 * - sazonal: cada mês restante repete o do ano anterior, corrigido pelo quanto o
 *   ano atual cresceu nos meses que os dois anos têm em comum;
 * - media: média dos meses encerrados, para meses sem base no ano anterior.
 *
 * Se um mês restante já vendeu mais que a estimativa, vale o realizado.
 *
 * @param vendas            [{ mes, total }] do ano, sem recorte
 * @param vendasAnteriores  [{ mes, total }] do ano anterior, sem recorte
 * @returns {{valor: number|null, metodo: "sazonal"|"media"|"indisponivel"}|null}
 *   null quando não há o que projetar (ano encerrado ou registros sem ano)
 */
export const calcularProjecao = ({
  ano,
  vendas,
  vendasAnteriores = [],
  hoje = new Date(),
}) => {
  const anoCorrente = hoje.getFullYear();
  if (ano == null || ano === SEM_ANO || ano < anoCorrente) return null;

  const mesCorrente = ano === anoCorrente ? hoje.getMonth() + 1 : 1;
  const encerrados = vendas.filter((v) => v.mes < mesCorrente);
  if (encerrados.length === 0) return { valor: null, metodo: "indisponivel" };

  const atual = new Map(vendas.map((v) => [v.mes, v.total]));
  const anterior = new Map(vendasAnteriores.map((v) => [v.mes, v.total]));

  const realizado = somarReais(encerrados.map((v) => v.total));
  const media = realizado / encerrados.length;

  const emComum = encerrados.filter((v) => anterior.has(v.mes));
  const baseAnterior = somarReais(emComum.map((v) => anterior.get(v.mes)));
  const crescimento =
    baseAnterior > 0 ? somarReais(emComum.map((v) => v.total)) / baseAnterior : null;

  let metodo = "media";
  let restante = 0;
  for (let mes = mesCorrente; mes <= 12; mes++) {
    let estimado = media;
    if (crescimento != null && anterior.has(mes)) {
      estimado = anterior.get(mes) * crescimento;
      metodo = "sazonal";
    }
    restante += Math.max(estimado, atual.get(mes) ?? 0);
  }

  return { valor: realizado + restante, metodo };
};

/**
 * Meta de um mês: a mensal, quando definida, ou um doze avos da anual.
 * null quando não há meta nenhuma.
 */
export const metaDoMes = ({ mes, metaAnual, metasMensais }) =>
  metasMensais?.get(mes) ?? (metaAnual > 0 ? metaAnual / 12 : null);

/**
 * Situação de um mês frente à meta: "atingida", "abaixo" ou null (sem meta, ou
 * mês em andamento ou futuro, que ainda pode alcançá-la).
 */
export const situacaoDoMes = ({ ano, mes, total, meta, hoje = new Date() }) => {
  if (total == null || !(meta > 0)) return null;
  if (total >= meta) return "atingida";
  const encerrado =
    ano < hoje.getFullYear() ||
    (ano === hoje.getFullYear() && mes < hoje.getMonth() + 1);
  return encerrado ? "abaixo" : null;
};

/** Texto da situação, para a cor nunca ser a única pista. */
export const textoSituacao = (situacao) =>
  ({ atingida: "Meta atingida", abaixo: "Abaixo da meta" })[situacao] ??
  "Mês em andamento";

/**
 * Parte da meta anual que cabe aos meses `de`..`ate`. Com as doze metas mensais
 * definidas, a divisão segue o peso de cada mês; sem elas, é igual entre os meses.
 *
 * @param metasMensais Map<mes, valor> ou null
 */
export const metaDoPeriodo = ({ metaAnual, metasMensais, de, ate }) => {
  const mensais = [...(metasMensais ?? [])];
  const somaDoAno = somarReais(mensais.map(([, valor]) => valor));

  if (mensais.length === 12 && somaDoAno > 0) {
    const somaDoPeriodo = somarReais(
      mensais.filter(([mes]) => mes >= de && mes <= ate).map(([, valor]) => valor)
    );
    return metaAnual * (somaDoPeriodo / somaDoAno);
  }
  return metaAnual * ((ate - de + 1) / 12);
};

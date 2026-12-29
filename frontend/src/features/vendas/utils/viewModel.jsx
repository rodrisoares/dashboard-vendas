import Icone from "@/components/Icone";
import { CORES_SERIE, COR_MEDIA, COR_META, COR_META_MENSAL } from "@/config/constants";
import {
  NOMES_MESES,
  formatarPercentual,
  formatarReal,
  mesAnteriorDe,
  rotuloAno,
} from "@/features/vendas/utils/vendas";
import { metaDoMes, metaDoPeriodo } from "@/features/vendas/utils/indicadores";

const CLASSE_TENDENCIA = { alta: "texto-alta", baixa: "texto-baixa", estavel: "" };

// Nome do ícone de tendência conforme o sinal da variação
const iconeTendencia = (v) => (v > 0 ? "alta" : v < 0 ? "baixa" : "estavel");

// Célula de variação percentual com seta e cor conforme o sinal
const renderVariacao = (v) => {
  if (v == null) return <span className="texto-suave">—</span>;
  const cls = v > 0 ? "texto-alta" : v < 0 ? "texto-baixa" : "";
  return (
    <span className={`celula-variacao ${cls}`}>
      <Icone nome={iconeTendencia(v)} tamanho={14} />
      {formatarPercentual(Math.abs(v))}
    </span>
  );
};

// Célula de atingimento da meta (% do realizado sobre a meta do mês)
const renderAtingido = (v) => {
  if (v == null) return <span className="texto-suave">—</span>;
  return (
    <span className={v >= 100 ? "texto-alta" : ""}>
      {formatarPercentual(v)}
    </span>
  );
};

/**
 * Variação percentual ano-a-ano (YoY) de um indicador. Devolve `null` quando
 * não há base de comparação (sem ano anterior ou base zero), para o card
 * simplesmente não exibir o selo de tendência.
 */
const variacaoYoY = (atual, anterior) => {
  if (anterior == null || anterior === 0) return null;
  return ((atual - anterior) / anterior) * 100;
};

// Monta o selo de tendência (delta) de um card a partir da variação YoY
const montarDelta = (atual, anterior, referencia) => {
  const valor = variacaoYoY(atual, anterior);
  return valor == null ? null : { valor, referencia };
};

// Faixa de meses legível: "Mar" ou "Jan–Mar".
const rotuloMeses = (de, ate) =>
  de === ate ? NOMES_MESES[de] : `${NOMES_MESES[de]}–${NOMES_MESES[ate]}`;

// Referência do selo YoY no comparativo. O servidor compara o ano corrente só até
// o último mês lançado; o recorte aparece no rótulo ("vs 2025 (Jan–Mar)").
const referenciaComparativo = ({ ano, mesFinalComparado }) => {
  const base = `vs ${rotuloAno(ano - 1)}`;
  if (!mesFinalComparado || mesFinalComparado >= 12) return base;
  return `${base} (${rotuloMeses(1, mesFinalComparado)})`;
};

// De onde saiu a projeção, para o número não parecer arbitrário.
const rodapeProjecao = (metodo, ano) =>
  ({
    sazonal: `com a sazonalidade de ${rotuloAno(ano - 1)}`,
    media: "com a média dos meses encerrados",
    indisponivel: "disponível após o 1º mês encerrado",
  })[metodo] ?? null;

/**
 * Aplica a configuração do usuário (ordem e visibilidade) aos cards do
 * dashboard: remove os ocultos e ordena conforme `ordemCards`. Cards sem
 * posição definida (ex.: novos) vão para o fim, preservando a ordem original.
 * Função pura — não conhece React nem localStorage.
 */
export const aplicarConfigCards = (cards, { ordemCards = [], cardsOcultos = [] } = {}) => {
  const visiveis = cards.filter((c) => !cardsOcultos.includes(c.id));
  const posicao = (id) => {
    const i = ordemCards.indexOf(id);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return [...visiveis].sort((a, b) => posicao(a.id) - posicao(b.id));
};

// Melhor e pior mês num card só. Com um único mês, os dois seriam o mesmo.
const linhasExtremos = ({ melhorMes, piorMes }) => {
  if (!melhorMes) return null;
  const linha = (icone, rotulo, classe, mes) => ({
    icone,
    rotulo,
    classe,
    texto: `${mes.nome} · ${formatarReal(mes.total)}`,
  });
  const melhor = linha("alta", "Melhor", "texto-alta", melhorMes);
  return !piorMes || piorMes.mes === melhorMes.mes
    ? [melhor]
    : [melhor, linha("baixa", "Pior", "texto-baixa", piorMes)];
};

/**
 * Situação de cada mês frente à sua meta, para colorir as barras: "atingida",
 * "abaixo" ou null (sem meta, sem venda, ou mês em andamento que ainda pode
 * alcançá-la). Devolve null quando nenhum mês tem meta.
 */
const situacoesDaMeta = ({ meses, totalPorMes, metaAnual, metasMensais, ano, hoje }) => {
  const metas = meses.map((mes) => metaDoMes({ mes, metaAnual, metasMensais }));
  if (metas.every((m) => m == null)) return null;

  return meses.map((mes, i) => {
    const total = totalPorMes.get(mes);
    if (total == null || metas[i] == null) return null;
    if (total >= metas[i]) return "atingida";
    const emAndamento =
      ano === hoje.getFullYear() && mes === hoje.getMonth() + 1;
    return emAndamento ? null : "abaixo";
  });
};

// Total por trimestre, para a rosca: quatro fatias se comparam a olho; doze, não.
// O rótulo traz os meses incluídos, porque um recorte pode pegar só parte deles.
const agruparPorTrimestre = (vendas) => {
  const totalGeral = vendas.reduce((soma, v) => soma + v.total, 0);
  const trimestres = [1, 2, 3, 4]
    .map((numero) => ({
      numero,
      vendas: vendas.filter((v) => Math.ceil(v.mes / 3) === numero),
    }))
    .filter((t) => t.vendas.length > 0)
    .map(({ numero, vendas: doTrimestre }) => {
      const total = doTrimestre.reduce((soma, v) => soma + v.total, 0);
      const meses = rotuloMeses(
        doTrimestre[0].mes,
        doTrimestre[doTrimestre.length - 1].mes
      );
      const parte = totalGeral > 0 ? (total / totalGeral) * 100 : 0;
      return {
        rotulo: `${numero}º tri (${meses}) · ${formatarPercentual(parte)}`,
        total,
      };
    });
  return {
    labels: trimestres.map((t) => t.rotulo),
    valores: trimestres.map((t) => t.total),
  };
};

/**
 * Cards de indicadores do modo único (um ano). Os quatro primeiros são fixos;
 * "% da Meta" compara com a parte da meta anual que cabe ao período em tela, e
 * "Projeção anual" só aparece quando há o que projetar (ano em andamento).
 */
function montarCardsUnico({
  resumo,
  resumoAnterior,
  refAnoAnterior,
  meta,
  metasMensais,
  mesDe,
  mesAte,
  ano,
  projecao,
  serieTotal,
  edicaoMeta,
}) {
  const cards = [
    {
      id: "total",
      titulo: "Total Vendido",
      icone: "total",
      valor: formatarReal(resumo.total),
      delta: montarDelta(resumo.total, resumoAnterior?.total, refAnoAnterior),
      // Série dos meses em tela: vira o sparkline do card herói.
      serie: serieTotal,
    },
    {
      id: "media",
      titulo: "Média Mensal",
      icone: "media",
      valor: formatarReal(resumo.media),
      delta: montarDelta(resumo.media, resumoAnterior?.media, refAnoAnterior),
    },
    {
      id: "variacao",
      titulo: "Variação (últ. mês)",
      icone: "variacao",
      valor:
        resumo.variacao == null
          ? "—"
          : formatarPercentual(Math.abs(resumo.variacao)),
      classeValor: CLASSE_TENDENCIA[resumo.tendencia],
    },
    {
      id: "extremos",
      titulo: "Melhor e pior mês",
      icone: "melhorMes",
      valor: "—",
      linhas: linhasExtremos(resumo),
    },
  ];

  // O card de meta existe SEMPRE, mesmo sem meta definida: é ele que abriga a
  // edição do valor, e esconder o card de quem ainda não tem meta escondia
  // justamente de quem mais precisava encontrá-lo.
  const metaNum = Number(meta);
  const temMeta = meta !== "" && !Number.isNaN(metaNum) && metaNum > 0;
  const anoInteiro = mesDe === 1 && mesAte === 12;
  const metaPeriodo =
    temMeta && !anoInteiro
      ? metaDoPeriodo({ metaAnual: metaNum, metasMensais, de: mesDe, ate: mesAte })
      : metaNum;
  const pct = temMeta ? (resumo.total / metaPeriodo) * 100 : 0;
  const atingida = temMeta && resumo.total >= metaPeriodo;

  // Num recorte, o rodapé também mantém à vista o avanço sobre o ano inteiro.
  let rodapeMeta = null;
  if (temMeta) {
    rodapeMeta = `${formatarReal(resumo.total)} de ${formatarReal(metaPeriodo)}`;
    if (!anoInteiro) {
      const pctAnual = formatarPercentual((resumo.total / metaNum) * 100);
      rodapeMeta += ` (${rotuloMeses(mesDe, mesAte)}) · ${pctAnual} da meta anual`;
    }
  }

  // Logo depois do total, e com o mesmo destaque dele.
  cards.splice(1, 0, {
    id: "meta",
    destaque: true,
    titulo: anoInteiro ? "% da Meta anual" : "% da Meta do período",
    icone: "meta",
    valor: temMeta ? formatarPercentual(pct) : "—",
    classeValor: atingida ? "texto-alta" : "",
    progresso: temMeta ? { percentual: pct, atingida } : null,
    rodape: rodapeMeta,
    // `edicao` transforma o valor do card num campo editável (ver SummaryCards).
    edicao: edicaoMeta
      ? { ...edicaoMeta, valorExibido: temMeta ? formatarPercentual(pct) : null }
      : null,
  });

  if (projecao) {
    cards.push({
      id: "projecao",
      titulo: "Projeção anual",
      icone: "projecao",
      valor: projecao.valor == null ? "—" : formatarReal(projecao.valor),
      rodape: rodapeProjecao(projecao.metodo, ano),
    });
  }

  return cards;
}

/**
 * Constrói, a partir do estado dos filtros e dos dados derivados, todo o
 * "view-model" da visualização: se há dados, os cards, os dados do gráfico,
 * as linhas de referência, o título e a tabela de detalhamento. Função pura
 * (sem hooks) — a página a envolve em useMemo.
 */
export function construirVisualizacao({
  comparar,
  comparativo,
  vendasFiltradas,
  resumo,
  resumoAnterior = null,
  ano,
  mostrarMedia,
  meta,
  // Map<mes, valor> das metas mensais do ano (modo único). Habilita a linha de
  // alvo por mês no gráfico e as colunas Meta/Atingido na tabela de detalhe.
  metasMensais = null,
  // Meses que a meta deve cobrir; o ano inteiro compara com a meta anual cheia.
  mesDe = 1,
  mesAte = 12,
  // Resultado de calcularProjecao; null esconde o card.
  projecao = null,
  // Tipo de gráfico: a rosca ("pie") agrupa por trimestre.
  tipo = "bar",
  hoje = new Date(),
  // Controles da edição inline da meta anual, repassados ao card (ver
  // SummaryCards). Opcional: sem eles o card de meta fica só de leitura.
  edicaoMeta = null,
}) {
  const temMetasMensais = !comparar && metasMensais && metasMensais.size > 0;

  // Meses do eixo X: todos entre o primeiro e o último com venda. Um mês sem
  // lançamento no meio vira lacuna (null), em vez de sumir e fazer meses
  // distantes parecerem vizinhos.
  const totalPorMes = new Map(vendasFiltradas.map((v) => [v.mes, v.total]));
  const primeiroMes = vendasFiltradas[0]?.mes ?? 1;
  const ultimoMes = vendasFiltradas[vendasFiltradas.length - 1]?.mes ?? 0;
  const mesesGrafico = Array.from(
    { length: ultimoMes - primeiroMes + 1 },
    (_, i) => primeiroMes + i
  );

  // Alvo por mês alinhado ao eixo do gráfico (null onde não há meta).
  const metaPorMes = temMetasMensais
    ? mesesGrafico.map((mes) => metasMensais.get(mes) ?? null)
    : null;
  const temDados = comparar
    ? comparativo.series.some((s) => s.valores.some((v) => v > 0))
    : vendasFiltradas.length > 0;

  const metaNum = Number(meta);
  const metaAnual = meta !== "" && metaNum > 0 ? metaNum : null;
  const porTrimestre = !comparar && tipo === "pie";
  const trimestres = porTrimestre ? agruparPorTrimestre(vendasFiltradas) : null;

  const dadosGrafico = comparar
    ? {
        labels: comparativo.labels,
        series: comparativo.series.map((s, i) => ({
          label: rotuloAno(s.ano),
          // O servidor preenche com 0 os meses sem venda; no gráfico são lacunas
          // (a linha do ano corrente cairia a zero nos meses que não chegaram).
          valores: s.valores.map((v) => (v === 0 ? null : v)),
          cor: CORES_SERIE[i % CORES_SERIE.length],
        })),
      }
    : porTrimestre
      ? {
          labels: trimestres.labels,
          series: [{ label: "Vendas", valores: trimestres.valores, cor: CORES_SERIE[0] }],
        }
    : {
        labels: mesesGrafico.map((mes) => NOMES_MESES[mes]),
        // Mês de cada posição do eixo, para o drill-down.
        meses: mesesGrafico,
        series: [
          {
            label: ano != null ? `Vendas ${rotuloAno(ano)}` : "Vendas",
            valores: mesesGrafico.map((mes) => totalPorMes.get(mes) ?? null),
            cor: CORES_SERIE[0],
            situacoes: situacoesDaMeta({
              meses: mesesGrafico,
              totalPorMes,
              metaAnual,
              metasMensais,
              ano,
              hoje,
            }),
          },
        ],
      };

  const linhasRef = [];
  if (!comparar && mostrarMedia && resumo.media > 0) {
    linhasRef.push({ label: "Média", valor: resumo.media, cor: COR_MEDIA });
  }
  if (metaAnual != null) {
    // O gráfico é mensal: a meta entra como a parcela de um mês. O valor do ano
    // inteiro esticaria o eixo Y e achataria as barras.
    linhasRef.push({
      label: "Meta anual ÷ 12",
      valor: metaAnual / 12,
      cor: COR_META,
    });
  }
  if (metaPorMes && metaPorMes.some((v) => v != null)) {
    linhasRef.push({ label: "Meta mensal", valores: metaPorMes, cor: COR_META_MENSAL });
  }

  const tituloGrafico = comparar
    ? "Comparativo anual"
    : `Vendas por ${porTrimestre ? "trimestre" : "mês"}${ano != null ? ` · ${rotuloAno(ano)}` : ""}`;

  // Referência do YoY: mesmo recorte de meses no ano anterior
  const refAnoAnterior = `vs ${rotuloAno(ano != null ? ano - 1 : null)}`;

  const cards = comparar
    ? comparativo.series.map((s) => ({
        id: `total-${s.ano}`,
        titulo: `Total ${rotuloAno(s.ano)}`,
        icone: "ano",
        serie: s.valores,
        // `total` e `variacao` (YoY vs. ano anterior) vêm prontos do servidor;
        // o reduce é fallback para casos sem o campo `total`.
        valor: formatarReal(s.total ?? s.valores.reduce((a, b) => a + b, 0)),
        delta:
          s.variacao == null
            ? null
            : { valor: s.variacao, referencia: referenciaComparativo(s) },
      }))
    : montarCardsUnico({
        resumo,
        resumoAnterior,
        refAnoAnterior,
        meta,
        metasMensais,
        mesDe,
        mesAte,
        ano,
        projecao,
        serieTotal: vendasFiltradas.map((v) => v.total),
        edicaoMeta,
      });

  const tabela = comparar
    ? {
        colunas: [
          { chave: "mes", rotulo: "Mês", formato: (v) => NOMES_MESES[v] ?? v },
          ...comparativo.series.map((s) => ({
            chave: `a${s.ano}`,
            rotulo: rotuloAno(s.ano),
            alinhamento: "right",
            total: "soma",
            formato: (v) => formatarReal(v),
          })),
        ],
        linhas: comparativo.labels.map((_, i) => {
          const linha = { mes: i + 1 };
          comparativo.series.forEach((s) => {
            linha[`a${s.ano}`] = s.valores[i];
          });
          return linha;
        }),
      }
    : {
        colunas: [
          { chave: "mes", rotulo: "Mês", formato: (v) => NOMES_MESES[v] ?? v },
          {
            chave: "total",
            rotulo: "Total",
            alinhamento: "right",
            total: "soma",
            formato: (v) => formatarReal(v),
          },
          // Colunas de meta só aparecem quando há metas mensais definidas.
          ...(temMetasMensais
            ? [
                {
                  chave: "meta",
                  rotulo: "Meta",
                  alinhamento: "right",
                  formato: (v) => (v == null ? "—" : formatarReal(v)),
                },
                {
                  chave: "atingido",
                  rotulo: "Atingido",
                  alinhamento: "right",
                  formato: (v) => renderAtingido(v),
                },
              ]
            : []),
          {
            chave: "variacao",
            rotulo: "Variação",
            alinhamento: "right",
            formato: (v) => renderVariacao(v),
          },
        ],
        linhas: vendasFiltradas.map((v, i, arr) => {
          const anterior = mesAnteriorDe(arr, i);
          let variacao = null;
          if (anterior && anterior.total !== 0) {
            variacao = ((v.total - anterior.total) / anterior.total) * 100;
          }
          const meta = temMetasMensais ? metasMensais.get(v.mes) ?? null : null;
          const atingido = meta && meta > 0 ? (v.total / meta) * 100 : null;
          return { mes: v.mes, total: v.total, variacao, meta, atingido };
        }),
      };

  return { temDados, dadosGrafico, linhasRef, tituloGrafico, cards, tabela };
}

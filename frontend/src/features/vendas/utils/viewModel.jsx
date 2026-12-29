import Icone from "@/components/Icone";
import { CORES_SERIE, COR_MEDIA, COR_META, COR_META_MENSAL } from "@/config/constants";
import {
  NOMES_MESES,
  formatarPercentual,
  formatarReal,
  mesAnteriorDe,
  rotuloAno,
} from "@/features/vendas/utils/vendas";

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

// Referência do selo YoY no comparativo. O servidor compara o ano corrente só até
// o último mês lançado; o recorte aparece no rótulo ("vs 2025 (Jan–Mar)").
const referenciaComparativo = ({ ano, mesFinalComparado }) => {
  const base = `vs ${rotuloAno(ano - 1)}`;
  if (!mesFinalComparado || mesFinalComparado >= 12) return base;
  const meses =
    mesFinalComparado === 1
      ? NOMES_MESES[1]
      : `${NOMES_MESES[1]}–${NOMES_MESES[mesFinalComparado]}`;
  return `${base} (${meses})`;
};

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

/**
 * Cards de indicadores do modo único (um ano). Os quatro primeiros são fixos;
 * "% da Meta" (com mini barra de progresso) só aparece com meta anual definida
 * e "Projeção anual" só quando há dados.
 */
function montarCardsUnico({
  resumo,
  resumoAnterior,
  refAnoAnterior,
  meta,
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
      id: "melhorMes",
      titulo: "Melhor Mês",
      icone: "melhorMes",
      valor: resumo.melhorMes
        ? `${resumo.melhorMes.nome} · ${formatarReal(resumo.melhorMes.total)}`
        : "—",
    },
    {
      id: "piorMes",
      titulo: "Pior Mês",
      icone: "piorMes",
      valor: resumo.piorMes
        ? `${resumo.piorMes.nome} · ${formatarReal(resumo.piorMes.total)}`
        : "—",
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
  ];

  // O card de meta existe SEMPRE, mesmo sem meta definida: é ele que abriga a
  // edição do valor, e esconder o card de quem ainda não tem meta escondia
  // justamente de quem mais precisava encontrá-lo.
  const metaNum = Number(meta);
  const temMeta = meta !== "" && !Number.isNaN(metaNum) && metaNum > 0;
  const pct = temMeta ? (resumo.total / metaNum) * 100 : 0;
  const atingida = temMeta && resumo.total >= metaNum;

  cards.push({
    id: "meta",
    titulo: "% da Meta anual",
    icone: "meta",
    valor: temMeta ? formatarPercentual(pct) : "—",
    classeValor: atingida ? "texto-alta" : "",
    progresso: temMeta ? { percentual: pct, atingida } : null,
    rodape: temMeta
      ? `${formatarReal(resumo.total)} de ${formatarReal(metaNum)}`
      : null,
    // `edicao` transforma o valor do card num campo editável (ver SummaryCards).
    edicao: edicaoMeta
      ? { ...edicaoMeta, valorExibido: temMeta ? formatarPercentual(pct) : null }
      : null,
  });

  if (resumo.media > 0) {
    cards.push({
      id: "projecao",
      titulo: "Projeção anual",
      icone: "projecao",
      valor: formatarReal(resumo.media * 12),
      rodape: "com base na média mensal",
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
  // Controles da edição inline da meta anual, repassados ao card (ver
  // SummaryCards). Opcional: sem eles o card de meta fica só de leitura.
  edicaoMeta = null,
}) {
  const temMetasMensais = !comparar && metasMensais && metasMensais.size > 0;
  // Alvo por mês alinhado às vendas filtradas (null onde não há meta).
  const metaPorMes = temMetasMensais
    ? vendasFiltradas.map((v) => metasMensais.get(v.mes) ?? null)
    : null;
  const temDados = comparar
    ? comparativo.series.some((s) => s.valores.some((v) => v > 0))
    : vendasFiltradas.length > 0;

  const dadosGrafico = comparar
    ? {
        labels: comparativo.labels,
        series: comparativo.series.map((s, i) => ({
          label: rotuloAno(s.ano),
          valores: s.valores,
          cor: CORES_SERIE[i % CORES_SERIE.length],
        })),
      }
    : {
        labels: vendasFiltradas.map((v) => v.nome),
        series: [
          {
            label: ano != null ? `Vendas ${rotuloAno(ano)}` : "Vendas",
            valores: vendasFiltradas.map((v) => v.total),
            cor: CORES_SERIE[0],
          },
        ],
      };

  const linhasRef = [];
  if (!comparar && mostrarMedia && resumo.media > 0) {
    linhasRef.push({ label: "Média", valor: resumo.media, cor: COR_MEDIA });
  }
  const metaNum = Number(meta);
  if (meta !== "" && !Number.isNaN(metaNum) && metaNum > 0) {
    // O gráfico é mensal: a meta entra como a parcela de um mês. O valor do ano
    // inteiro esticaria o eixo Y e achataria as barras.
    linhasRef.push({
      label: "Meta anual ÷ 12",
      valor: metaNum / 12,
      cor: COR_META,
    });
  }
  if (metaPorMes && metaPorMes.some((v) => v != null)) {
    linhasRef.push({ label: "Meta mensal", valores: metaPorMes, cor: COR_META_MENSAL });
  }

  const tituloGrafico = comparar
    ? "Comparativo anual"
    : `Vendas por mês${ano != null ? ` · ${rotuloAno(ano)}` : ""}`;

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

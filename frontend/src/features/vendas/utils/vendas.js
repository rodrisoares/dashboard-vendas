import { somarReais } from "@/lib/dinheiro";

// Nomes dos meses (índice 1 = Janeiro)
export const NOMES_MESES = [
  "", // índice 0 não usado (meses começam em 1)
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];

// Nomes por extenso, para listas em que há espaço (mesmo índice de NOMES_MESES)
export const NOMES_MESES_COMPLETOS = [
  "",
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

/**
 * Valor sentinela para registros sem ano definido. Registros antigos podem
 * não ter o campo `ano` (a agregação do servidor devolve `ano: null` para
 * eles). Em vez de sumirem do filtro, são agrupados sob este valor e exibidos
 * como "Sem ano". Zero é usado por ordenar antes de qualquer ano real.
 */
export const SEM_ANO = 0;

/**
 * Normaliza o ano de um registro: números válidos são mantidos; ausência
 * (null/undefined) vira o sentinela SEM_ANO.
 * @param {number|null|undefined} ano
 * @returns {number}
 */
export const normalizarAno = (ano) => (typeof ano === "number" ? ano : SEM_ANO);

/**
 * Rótulo legível de um ano, tratando o sentinela de ano ausente.
 * @param {number} ano
 * @returns {string}
 */
export const rotuloAno = (ano) =>
  ano === SEM_ANO || ano == null ? "Sem ano" : String(ano);

// Formatadores localizados (pt-BR) criados uma única vez no módulo. Construir
// um Intl.NumberFormat não é barato e essas funções são chamadas com muita
// frequência (ex.: callbacks de ticks/tooltip do gráfico), então reaproveitar
// a mesma instância evita recriá-la a cada chamada.
const formatadorReal = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const formatadorPercentual = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

// Formata um número como moeda brasileira (R$)
export const formatarReal = (valor) => formatadorReal.format(valor ?? 0);

const formatadorCompacto = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

// Moeda abreviada, para onde falta espaço (ex.: R$ 12 mil, R$ 1,5 mi)
export const formatarRealCompacto = (valor) =>
  formatadorCompacto.format(valor ?? 0);

const formatadorDataHora = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

// Data e hora curtas (ex.: 28/12/26, 14:32); "—" sem data válida
export const formatarDataHora = (valor) => {
  const data = new Date(valor ?? NaN);
  return Number.isNaN(data.getTime()) ? "—" : formatadorDataHora.format(data);
};

const formatadorHora = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
});

const inicioDoDia = (data) =>
  new Date(data.getFullYear(), data.getMonth(), data.getDate());

// Data como se diz no dia a dia: "hoje, 14:26", "ontem, 09:10", "há 3 dias" e,
// a partir de 30 dias, só a data.
export const formatarDataRelativa = (valor, agora = new Date()) => {
  const data = new Date(valor ?? NaN);
  if (Number.isNaN(data.getTime())) return "—";

  // Conta dias do calendário; arredonda porque o horário de verão muda a duração.
  const dias = Math.round((inicioDoDia(agora) - inicioDoDia(data)) / 86400000);
  if (dias === 0) return `hoje, ${formatadorHora.format(data)}`;
  if (dias === 1) return `ontem, ${formatadorHora.format(data)}`;
  if (dias > 1 && dias < 30) return `há ${dias} dias`;
  return data.toLocaleDateString("pt-BR");
};

// Mês e ano de um lançamento (ex.: "Dez 2026")
export const rotuloPeriodo = ({ mes, ano }) =>
  `${NOMES_MESES[mes] ?? mes} ${rotuloAno(ano)}`;

// Formata um número como percentual (ex.: 12,3%)
export const formatarPercentual = (valor) =>
  `${formatadorPercentual.format(valor ?? 0)}%`;

// Formatador do VALOR dentro de um campo de entrada: sem o "R$" (o rótulo do
// campo já diz a moeda) e sempre com duas casas.
const formatadorEntrada = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formata um número para exibição num campo de moeda (ex.: 45000 → "45.000,00"). */
export const formatarEntradaMoeda = (valor) =>
  valor == null || Number.isNaN(valor) ? "" : formatadorEntrada.format(valor);

/**
 * Converte o que o usuário digitou num campo de moeda para número, aceitando
 * as formas que ele realisticamente usa: "45000", "45000,50", "45000.50",
 * "45.000,50", "R$ 45.000,50" e, colado de sistemas em inglês, "45,000.50".
 *
 * O caso ambíguo é o ponto sozinho: "1.500" pode ser mil e quinhentos
 * (separador de milhar pt-BR) ou um e meio (decimal en-US). A regra aqui é
 * tratá-lo como milhar só quando o texto tem a CARA de milhar agrupado —
 * grupos de exatamente três dígitos até o fim ("1.500", "45.000.000"). Assim
 * "1.5" e "1500.50" continuam sendo lidos como decimal.
 *
 * @returns {number|null} o número, ou null quando não há valor interpretável
 */
export const parseMoeda = (texto) => {
  if (typeof texto === "number") return Number.isFinite(texto) ? texto : null;
  if (texto == null) return null;

  const limpo = String(texto).replace(/[^\d.,-]/g, "").trim();
  if (limpo === "" || limpo === "-") return null;

  let normalizado;
  if (/^-?\d{1,3}(,\d{3})+\.\d*$/.test(limpo)) {
    // Vírgulas agrupando milhares antes de um ponto: formato americano.
    normalizado = limpo.replace(/,/g, "");
  } else if (limpo.includes(",")) {
    // Nos demais casos com vírgula, ela é o separador decimal: o ponto só pode ser milhar.
    normalizado = limpo.replace(/\./g, "").replace(",", ".");
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(limpo)) {
    // Só pontos, em grupos de três: milhar.
    normalizado = limpo.replace(/\./g, "");
  } else {
    // Só pontos, fora do padrão de milhar: decimal (ex.: "1500.50", "1.5").
    normalizado = limpo;
  }

  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : null;
};

/**
 * Extrai do resumo agregado as vendas de um ano, no formato usado pelo
 * gráfico/cards ({mes, nome, total}), ordenadas por mês.
 * @param {Array<{ano:number|null, mes:number, total:number}>} resumo
 * @param {number} ano
 */
export const mesesDoResumo = (resumo = [], ano) =>
  resumo
    .filter((r) => normalizarAno(r.ano) === ano)
    .map((r) => ({
      mes: r.mes,
      nome: NOMES_MESES[r.mes] ?? `Mês ${r.mes}`,
      total: r.total,
    }))
    .sort((a, b) => a.mes - b.mes);

/**
 * O item imediatamente anterior da lista, desde que seja o mês de calendário
 * anterior. Com um mês sem lançamentos no meio (Jan, Mar), não há base para a
 * variação mensal: devolve null em vez de comparar meses distantes.
 */
export const mesAnteriorDe = (vendasPorMes, indice) => {
  const anterior = vendasPorMes[indice - 1];
  return anterior && anterior.mes === vendasPorMes[indice].mes - 1
    ? anterior
    : null;
};

/**
 * Calcula os indicadores exibidos nos cards de resumo, incluindo a variação
 * percentual do último mês em relação ao anterior e a tendência.
 * @param {Array<{mes:number, nome:string, total:number}>} vendasPorMes
 */
export const calcularResumo = (vendasPorMes = []) => {
  if (vendasPorMes.length === 0) {
    return {
      total: 0,
      media: 0,
      melhorMes: null,
      piorMes: null,
      qtdMeses: 0,
      variacao: null,
      tendencia: "estavel",
    };
  }

  const total = somarReais(vendasPorMes.map((v) => v.total));
  const melhorMes = vendasPorMes.reduce((maior, v) =>
    v.total > maior.total ? v : maior
  );
  const piorMes = vendasPorMes.reduce((menor, v) =>
    v.total < menor.total ? v : menor
  );

  // Variação do último mês disponível em relação ao mês anterior a ele
  let variacao = null;
  let tendencia = "estavel";
  const indiceUltimo = vendasPorMes.length - 1;
  const mesAnterior = mesAnteriorDe(vendasPorMes, indiceUltimo);
  if (mesAnterior) {
    const ultimo = vendasPorMes[indiceUltimo].total;
    const penultimo = mesAnterior.total;
    if (penultimo !== 0) {
      variacao = ((ultimo - penultimo) / penultimo) * 100;
    } else {
      variacao = ultimo !== 0 ? 100 : 0;
    }
    tendencia = variacao > 0 ? "alta" : variacao < 0 ? "baixa" : "estavel";
  }

  return {
    total,
    media: total / vendasPorMes.length,
    melhorMes,
    piorMes,
    qtdMeses: vendasPorMes.length,
    variacao,
    tendencia,
  };
};

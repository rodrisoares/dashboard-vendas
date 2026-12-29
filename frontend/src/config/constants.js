// Constantes de configuração da aplicação, centralizadas para evitar
// "números mágicos" e strings repetidas espalhadas pelo código.

// Paginação da lista de gerenciamento: padrão e opções de itens por página
// (o servidor aceita no máximo 100)
export const LIMITE_PAGINA = 10;
export const LIMITES_PAGINA = [10, 25, 50, 100];

// Limites de negócio da venda — espelham backend/src/config/regras.js. Ficam
// duplicados aqui de propósito: o frontend é um pacote separado e não importa
// o backend; a fonte da verdade continua sendo o servidor (que revalida tudo).
export const LIMITES_VENDA = {
  mes: { min: 1, max: 12 },
  ano: { min: 2000, max: new Date().getFullYear() + 1 },
  valor: { min: 0 },
};

// Intervalo do auto-refresh do dashboard (ms)
export const INTERVALO_AUTO_REFRESH = 15000;

// Chaves usadas no localStorage
export const STORAGE = {
  // A URL (query string) continua sendo a fonte da verdade dos filtros e mantém
  // a view compartilhável. O localStorage guarda a ÚLTIMA seleção para restaurar
  // quando o usuário volta a uma URL "limpa" (sem parâmetros).
  tema: "tema",
  config: "dashboardConfig",
  filtros: "dashboardFiltros",
};

// Cards de indicadores do dashboard (modo não-comparativo). A ordem aqui é a
// padrão; o usuário pode reordenar/ocultar via painel de personalização, e a
// preferência é persistida no localStorage. Os `id` casam com os cards
// produzidos pelo view-model.
export const CARDS_DASHBOARD = [
  { id: "total", rotulo: "Total Vendido" },
  { id: "media", rotulo: "Média Mensal" },
  { id: "melhorMes", rotulo: "Melhor Mês" },
  { id: "piorMes", rotulo: "Pior Mês" },
  { id: "variacao", rotulo: "Variação (últ. mês)" },
  { id: "meta", rotulo: "% da Meta" },
  { id: "projecao", rotulo: "Projeção anual" },
];

// Tipos de visualização disponíveis (gráficos + modo lista). Compartilhado
// entre a barra de filtros e o seletor de gráfico padrão da personalização.
export const TIPOS_VISUALIZACAO = [
  { valor: "bar", rotulo: "Barra" },
  { valor: "line", rotulo: "Linha" },
  { valor: "pie", rotulo: "Pizza" },
  { valor: "lista", rotulo: "Lista" },
];

// O tipo pode vir da URL ou do localStorage, que aceitam qualquer texto; um tipo
// desconhecido derrubaria o Chart.js. Devolve `padrao` quando não é válido.
export const tipoValidoOu = (tipo, padrao) =>
  TIPOS_VISUALIZACAO.some((t) => t.valor === tipo) ? tipo : padrao;

// Configuração padrão do dashboard (usada quando não há nada salvo)
export const CONFIG_PADRAO = {
  ordemCards: CARDS_DASHBOARD.map((c) => c.id),
  cardsOcultos: [],
  graficoPadrao: "bar",
};

// Cores das séries do gráfico (uma por ano no modo comparativo)
export const CORES_SERIE = [
  "#4bc0c0", "#36a2eb", "#ff6384", "#ff9f40", "#9966ff", "#4dd0a0",
];

// Cores das linhas de referência do gráfico
export const COR_MEDIA = "#f59e0b";
export const COR_META = "#ef4444";
export const COR_META_MENSAL = "#a855f7";

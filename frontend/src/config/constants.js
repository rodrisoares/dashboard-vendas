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
  ano: {
    min: 2000,
    // Lido a cada validação: a aba pode ficar aberta na virada do ano.
    get max() {
      return new Date().getFullYear() + 1;
    },
  },
  valor: { min: 0, max: 999_999_999_999.99 },
};

// Anos que o comparativo aceita de uma vez (o mesmo teto do servidor).
export const MAX_ANOS_COMPARATIVO = 10;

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
  { id: "meta", rotulo: "% da Meta" },
  { id: "media", rotulo: "Média Mensal" },
  { id: "variacao", rotulo: "Variação (últ. mês)" },
  { id: "extremos", rotulo: "Melhor e pior mês" },
  { id: "projecao", rotulo: "Projeção anual" },
];

// Tipos de visualização disponíveis (gráficos + modo lista). A rosca mantém o
// valor "pie" da antiga pizza, para links e preferências salvas seguirem válidos.
// Compartilhado
// entre a barra de filtros e o seletor de gráfico padrão da personalização.
export const TIPOS_VISUALIZACAO = [
  { valor: "bar", rotulo: "Barra" },
  { valor: "line", rotulo: "Linha" },
  { valor: "pie", rotulo: "Rosca" },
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

// Cores das barras conforme a meta do mês. Turquesa e laranja se distinguem
// também para quem não diferencia verde de vermelho.
export const COR_ATINGIDA = CORES_SERIE[0];
export const COR_ABAIXO = "#e07a3f";
export const COR_SEM_SITUACAO = "#94a3b8";

// O turquesa claro some sobre o fundo branco: no tema claro, o gráfico usa o
// mesmo tom escuro de --primaria (ver index.css).
export const COR_PRIMARIA_CLARO = "#0f766e";

// Cores das linhas de referência do gráfico
export const COR_MEDIA = "#f59e0b";
export const COR_META = "#ef4444";
export const COR_META_MENSAL = "#a855f7";

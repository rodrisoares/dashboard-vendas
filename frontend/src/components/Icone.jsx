import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  ChartColumn,
  ChartLine,
  ChartPie,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Copy,
  Equal,
  EllipsisVertical,
  Info,
  LayoutDashboard,
  List,
  Minus,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Split,
  Sun,
  Target,
  TrendingDown,
  TrendingUp,
  Trash2,
  Trophy,
  Undo2,
  Wallet,
  X,
} from "lucide-react";

/**
 * Registro central de ícones. A aplicação inteira pede ícones por NOME
 * ("total", "editar", "excluir"), nunca importando de lucide-react direto.
 *
 * Duas razões:
 * 1. Trocar o conjunto de ícones vira uma edição neste arquivo, em vez de uma
 *    caçada por toda a base.
 * 2. Camadas sem JSX — como o view-model, que monta os cards — conseguem
 *    escolher um ícone devolvendo uma string, sem importar componentes.
 *
 * Antes eram emojis: renderizavam diferente em cada sistema operacional
 * (💰 no Windows não é o mesmo desenho que no Mac ou no Android), não
 * acompanhavam a cor do tema e davam ao app um ar de rascunho.
 */
const ICONES = {
  // Indicadores do dashboard
  total: Wallet,
  media: ChartColumn,
  melhorMes: Trophy,
  piorMes: TrendingDown,
  variacao: TrendingUp,
  meta: Target,
  projecao: Sparkles,
  ano: CalendarDays,

  // Tipos de visualização
  bar: ChartColumn,
  line: ChartLine,
  pie: ChartPie,
  lista: List,

  // Navegação
  dashboard: LayoutDashboard,
  gerenciar: List,
  anterior: ChevronLeft,
  proxima: ChevronRight,

  // Ações
  adicionar: Plus,
  editar: Pencil,
  excluir: Trash2,
  atualizar: RefreshCw,
  auto: RefreshCw,
  configurar: Settings,
  mais: EllipsisVertical,
  filtrar: SlidersHorizontal,
  fechar: X,
  desfazer: Undo2,
  copiar: Copy,
  distribuir: Split,
  confirmar: Check,

  // Estados e feedback
  sucesso: CircleCheck,
  erro: CircleAlert,
  info: Info,
  alta: ArrowUp,
  baixa: ArrowDown,
  estavel: Minus,
  igual: Equal,

  // Tema
  claro: Sun,
  escuro: Moon,
};

/**
 * Renderiza um ícone pelo nome.
 *
 * Por padrão é decorativo (`aria-hidden`), porque quase sempre acompanha um
 * texto que já diz a mesma coisa; passe `rotulo` quando o ícone for a única
 * informação (um botão só com ícone, por exemplo).
 */
export const Icone = ({ nome, tamanho = 18, rotulo, className, ...resto }) => {
  const Componente = ICONES[nome];
  if (!Componente) return null;

  return (
    <Componente
      size={tamanho}
      className={className}
      aria-hidden={rotulo ? undefined : "true"}
      aria-label={rotulo}
      role={rotulo ? "img" : undefined}
      focusable="false"
      {...resto}
    />
  );
};

export default Icone;

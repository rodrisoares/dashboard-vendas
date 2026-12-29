import { Bar, Line, Pie } from "react-chartjs-2";
import {
  Chart as ChartJS,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  LinearScale,
  CategoryScale,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { formatarReal } from "@/features/vendas/utils/vendas";
import { useTema } from "@/context/theme";

// Registra tudo que os três tipos de gráfico (barra, linha e pizza) precisam
ChartJS.register(
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  LinearScale,
  CategoryScale,
  Title,
  Tooltip,
  Legend,
  Filler
);

// Paleta usada no gráfico de pizza (uma cor por fatia)
const PALETA_PIZZA = [
  "#4bc0c0", "#36a2eb", "#ff6384", "#ff9f40", "#ffcd56", "#9966ff",
  "#4dd0a0", "#f67280", "#00b8a9", "#c06c84", "#6c5b7b", "#f8b195",
];

// Converte uma cor hex (#rrggbb) para rgba com a opacidade dada
const corComAlpha = (hex, alpha) => {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

// O CSS de prefers-reduced-motion não alcança o que é desenhado no canvas,
// então a animação do gráfico precisa ser desligada aqui também.
const movimentoReduzido = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// O canvas do Chart.js não entende variáveis CSS, então definimos as cores
// de texto/grade de acordo com o tema atual.
const cores = (dark) => ({
  texto: dark ? "#e5e7eb" : "#1f2937",
  textoSuave: dark ? "#9ca3af" : "#6b7280",
  grade: dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
});

/**
 * Gráfico genérico de vendas. O tema (claro/escuro) vem do contexto.
 * @param labels  rótulos do eixo X
 * @param series  [{ label, valores, cor }] — uma ou mais séries; valor null é
 *                um período sem venda (lacuna)
 * @param tipo    "bar" | "line" | "pie"
 * @param linhas  [{ label, valor?, valores?, cor }] — linhas de referência.
 *                `valor` desenha uma linha reta; `valores` (array alinhado aos
 *                labels) desenha um alvo que varia por ponto (ex.: meta mensal).
 * @param titulo  título exibido acima do gráfico
 * @param onSelecionarPonto  (indice) => void — quando dado, o gráfico fica
 *                clicável (drill-down): clicar num ponto/barra chama com o índice.
 */
const SalesChart = ({
  labels,
  series,
  tipo = "bar",
  linhas = [],
  titulo = "",
  onSelecionarPonto,
}) => {
  const { dark } = useTema();
  const ehPizza = tipo === "pie";
  const c = cores(dark);

  // Posições desenhadas. A pizza não tem como mostrar uma lacuna, então pula os
  // períodos sem venda, que virariam itens de legenda sem fatia.
  const posicoes = labels
    .map((_, i) => i)
    .filter((i) => !ehPizza || series[0]?.valores[i] != null);

  let datasets;
  if (ehPizza) {
    const s = series[0] ?? { label: "", valores: [] };
    datasets = [
      {
        label: s.label,
        data: posicoes.map((i) => s.valores[i]),
        backgroundColor: posicoes.map(
          (i) => PALETA_PIZZA[i % PALETA_PIZZA.length]
        ),
        borderWidth: 2,
      },
    ];
  } else {
    // Uma série de dados por ano/coleção
    const seriesDatasets = series.map((s) => ({
      type: tipo,
      label: s.label,
      data: s.valores,
      backgroundColor:
        tipo === "line" ? corComAlpha(s.cor, 0.15) : corComAlpha(s.cor, 0.65),
      borderColor: s.cor,
      borderWidth: 2,
      fill: tipo === "line" && series.length === 1,
      tension: 0.35,
      pointBackgroundColor: s.cor,
      pointRadius: tipo === "line" ? 3 : 0,
    }));

    // Linhas de referência (média/meta) — sempre desenhadas como linha tracejada.
    // `valores` (por ponto) tem precedência sobre `valor` (constante); pontos
    // null viram lacunas (meses sem meta definida).
    const linhasDatasets = linhas.map((l) => ({
      type: "line",
      label: l.label,
      // Marca como linha de referência (Média/Meta) para o tooltip manter o
      // rótulo mesmo quando há uma única série de dados.
      _referencia: true,
      data: l.valores ?? labels.map(() => l.valor),
      borderColor: l.cor,
      borderWidth: 2,
      borderDash: [6, 6],
      pointRadius: 0,
      fill: false,
      tension: 0,
      spanGaps: false,
    }));

    datasets = [...seriesDatasets, ...linhasDatasets];
  }

  const data = { labels: posicoes.map((i) => labels[i]), datasets };
  const mostrarLegenda = ehPizza || series.length > 1 || linhas.length > 0;

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    ...(movimentoReduzido() ? { animation: false } : {}),
    // Drill-down: clicar num ponto/barra devolve o índice; o cursor vira "mão"
    // quando há um elemento sob o mouse.
    onClick: onSelecionarPonto
      ? (_evt, elementos) => {
          if (elementos.length) onSelecionarPonto(posicoes[elementos[0].index]);
        }
      : undefined,
    onHover: onSelecionarPonto
      ? (evt, elementos) => {
          if (evt.native?.target) {
            evt.native.target.style.cursor = elementos.length ? "pointer" : "default";
          }
        }
      : undefined,
    plugins: {
      legend: {
        display: mostrarLegenda,
        position: ehPizza ? "right" : "top",
        labels: { color: c.texto },
      },
      // O título é renderizado em HTML (ver abaixo), não no canvas — texto em
      // canvas fica borrado, sobretudo em telas de alta densidade (DPR > 1).
      title: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const valor = ehPizza ? ctx.parsed : ctx.parsed.y;
            // Mostra o rótulo da série só quando ele agrega informação: no
            // comparativo (várias séries) ou nas linhas de referência. Com uma
            // única série, o tooltip exibe apenas o valor.
            const mostrarNome = ctx.dataset._referencia || series.length > 1;
            const nome =
              mostrarNome && ctx.dataset.label ? `${ctx.dataset.label}: ` : "";
            return ` ${nome}${formatarReal(valor)}`;
          },
        },
      },
    },
    scales: ehPizza
      ? {}
      : {
          x: {
            ticks: { color: c.textoSuave },
            grid: { color: c.grade },
          },
          y: {
            beginAtZero: true,
            ticks: {
              color: c.textoSuave,
              callback: (valor) => formatarReal(valor),
            },
            grid: { color: c.grade },
          },
        },
  };

  const Grafico = ehPizza ? Pie : tipo === "line" ? Line : Bar;

  // Resumo falado do gráfico: um <canvas> é uma imagem opaca para leitor de
  // tela, que sem isto anunciaria apenas "gráfico" e nada do conteúdo.
  const descricao = [
    titulo || "Gráfico de vendas",
    `${labels.length} períodos`,
    series.map((s) => `série ${s.label}`).join(", "),
    ...linhas.map((l) => `linha de referência ${l.label}`),
  ]
    .filter(Boolean)
    .join(". ");

  return (
    <div className="grafico__conteudo">
      {titulo && <h3 className="grafico__titulo">{titulo}</h3>}
      <div className="grafico__canvas">
        {/* O react-chartjs-2 já renderiza o <canvas> com role="img"; o rótulo
            vai direto nele, e não num wrapper — dois elementos com role="img"
            fariam o leitor de tela anunciar o gráfico duas vezes. */}
        <Grafico data={data} options={options} aria-label={descricao} />
      </div>

      {/*
        Os mesmos números em tabela, visível só para tecnologia assistiva. O
        modo "Lista" já mostra isso na tela, mas depende de o usuário saber
        trocar a visualização — a alternativa textual precisa existir sempre.
      */}
      <table className="sr-only">
        <caption>{titulo || "Dados do gráfico"}</caption>
        <thead>
          <tr>
            <th scope="col">Período</th>
            {series.map((s) => (
              <th scope="col" key={s.label}>
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map((rotulo, i) => (
            <tr key={rotulo}>
              <th scope="row">{rotulo}</th>
              {series.map((s) => (
                <td key={s.label}>
                  {s.valores[i] == null
                    ? "Sem venda"
                    : formatarReal(s.valores[i])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default SalesChart;

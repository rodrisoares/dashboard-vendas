import { Bar, Doughnut, Line } from "react-chartjs-2";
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
import {
  CORES_SERIE,
  COR_ABAIXO,
  COR_ATINGIDA,
  COR_PRIMARIA_CLARO,
  COR_SEM_SITUACAO,
} from "@/config/constants";
import { formatarReal, formatarRealCompacto } from "@/features/vendas/utils/vendas";
import { useTema } from "@/context/theme";

// Registra tudo que os três tipos de gráfico (barra, linha e rosca) precisam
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

// Situação do mês frente à meta: cor da barra e texto da legenda, do tooltip e
// da tabela acessível (a cor nunca é a única pista).
const SITUACOES = {
  atingida: { cor: COR_ATINGIDA, texto: "Meta atingida" },
  abaixo: { cor: COR_ABAIXO, texto: "Abaixo da meta" },
};

// No tema claro, o turquesa claro dá lugar ao tom escuro da marca.
const corNoTema = (cor, dark) =>
  !dark && cor === CORES_SERIE[0] ? COR_PRIMARIA_CLARO : cor;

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
  superficie: dark ? "#1e293b" : "#ffffff",
  grade: dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
});

/**
 * Gráfico genérico de vendas. O tema (claro/escuro) vem do contexto.
 * @param labels  rótulos do eixo X
 * @param series  [{ label, valores, cor, situacoes? }] — uma ou mais séries; valor
 *                null é um período sem venda (lacuna). `situacoes` ("atingida",
 *                "abaixo" ou null por ponto) colore as barras conforme a meta.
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
  const ehRosca = tipo === "pie";
  const c = cores(dark);
  const situacoes = tipo === "bar" ? series[0]?.situacoes : null;

  let datasets;
  if (ehRosca) {
    const s = series[0] ?? { label: "", valores: [] };
    datasets = [
      {
        label: s.label,
        data: s.valores,
        backgroundColor: s.valores.map((_, i) =>
          corNoTema(CORES_SERIE[i % CORES_SERIE.length], dark)
        ),
        borderColor: c.superficie,
        borderWidth: 2,
      },
    ];
  } else {
    // Uma série de dados por ano/coleção
    const seriesDatasets = series.map((s) => {
      const cor = corNoTema(s.cor, dark);
      const coresBarras = situacoes?.map((situacao) =>
        corNoTema(SITUACOES[situacao]?.cor ?? COR_SEM_SITUACAO, dark)
      );
      return {
        type: tipo,
        label: s.label,
        data: s.valores,
        backgroundColor:
          coresBarras?.map((corBarra) => corComAlpha(corBarra, 0.65)) ??
          corComAlpha(cor, tipo === "line" ? 0.15 : 0.65),
        borderColor: coresBarras ?? cor,
        borderWidth: 2,
        fill: tipo === "line" && series.length === 1,
        tension: 0.35,
        pointBackgroundColor: cor,
        pointRadius: tipo === "line" ? 3 : 0,
      };
    });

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

  const data = { labels, datasets };
  const mostrarLegenda = ehRosca || series.length > 1 || linhas.length > 0;

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    ...(movimentoReduzido() ? { animation: false } : {}),
    // Drill-down: clicar num ponto/barra devolve o índice; o cursor vira "mão"
    // quando há um elemento sob o mouse.
    onClick: onSelecionarPonto
      ? (_evt, elementos) => {
          if (elementos.length) onSelecionarPonto(elementos[0].index);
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
        position: ehRosca ? "bottom" : "top",
        labels: {
          color: c.texto,
          // Com as barras coloridas pela meta, a série tem mais de uma cor; quem a
          // explica é a legenda em HTML acima do gráfico.
          filter: (item, dados) =>
            !situacoes || dados.datasets[item.datasetIndex]?._referencia,
        },
      },
      // O título é renderizado em HTML (ver abaixo), não no canvas — texto em
      // canvas fica borrado, sobretudo em telas de alta densidade (DPR > 1).
      title: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const valor = ehRosca ? ctx.parsed : ctx.parsed.y;
            // Mostra o rótulo da série só quando ele agrega informação: no
            // comparativo (várias séries) ou nas linhas de referência. Com uma
            // única série, o tooltip exibe apenas o valor.
            const mostrarNome = ctx.dataset._referencia || series.length > 1;
            const nome =
              mostrarNome && ctx.dataset.label ? `${ctx.dataset.label}: ` : "";
            const situacao =
              !ctx.dataset._referencia &&
              SITUACOES[situacoes?.[ctx.dataIndex]]?.texto;
            return ` ${nome}${formatarReal(valor)}${situacao ? ` · ${situacao}` : ""}`;
          },
        },
      },
    },
    scales: ehRosca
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
              callback: (valor) => formatarRealCompacto(valor),
            },
            grid: { color: c.grade },
          },
        },
  };

  const Grafico = ehRosca ? Doughnut : tipo === "line" ? Line : Bar;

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
      {situacoes && (
        <ul className="grafico__legenda">
          {Object.values(SITUACOES).map(({ cor, texto }) => (
            <li key={texto}>
              <span style={{ background: corNoTema(cor, dark) }} /> {texto}
            </li>
          ))}
          {situacoes.some((s, i) => s == null && series[0].valores[i] != null) && (
            <li>
              <span style={{ background: COR_SEM_SITUACAO }} /> Em andamento ou sem meta
            </li>
          )}
        </ul>
      )}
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
            {situacoes && <th scope="col">Meta</th>}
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
              {situacoes && <td>{SITUACOES[situacoes[i]]?.texto ?? "—"}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default SalesChart;

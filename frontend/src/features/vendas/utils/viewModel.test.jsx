import { describe, it, expect } from "vitest";
import { aplicarConfigCards, construirVisualizacao } from "./viewModel";

const resumoSingle = {
  total: 300,
  media: 150,
  melhorMes: { mes: 2, nome: "Fev", total: 200 },
  piorMes: { mes: 1, nome: "Jan", total: 100 },
  qtdMeses: 2,
  variacao: 100,
  tendencia: "alta",
};

const vendasFiltradas = [
  { mes: 1, nome: "Jan", total: 100 },
  { mes: 2, nome: "Fev", total: 200 },
];

describe("construirVisualizacao — modo único", () => {
  const vm = construirVisualizacao({
    comparar: false,
    comparativo: { labels: [], series: [] },
    vendasFiltradas,
    resumo: resumoSingle,
    ano: 2024,
    mostrarMedia: false,
    meta: "",
    projecao: { valor: 1800, metodo: "sazonal" },
  });

  it("mostra a projeção com a origem do cálculo", () => {
    const card = vm.cards.find((c) => c.id === "projecao");
    expect(card.valor).toContain("1.800");
    expect(card.rodape).toBe("com a sazonalidade de 2023");
  });

  it("compara com a parte da meta que cabe ao período", () => {
    const { cards } = construirVisualizacao({
      comparar: false,
      comparativo: { labels: [], series: [] },
      vendasFiltradas,
      resumo: resumoSingle, // total 300
      ano: 2024,
      mostrarMedia: false,
      meta: 1200,
      mesDe: 1,
      mesAte: 2,
    });
    const card = cards.find((c) => c.id === "meta");
    // Jan–Fev respondem por 200 dos 1200: 300 já é 150%.
    expect(card.titulo).toBe("% da Meta do período");
    expect(card.progresso).toEqual({ percentual: 150, atingida: true });
    expect(card.rodape).toContain("(Jan–Fev) · 25,0% da meta anual");
  });

  it("mantém no eixo o mês sem venda, como lacuna", () => {
    const { dadosGrafico, linhasRef } = construirVisualizacao({
      comparar: false,
      comparativo: { labels: [], series: [] },
      vendasFiltradas: [
        { mes: 2, nome: "Fev", total: 100 },
        { mes: 4, nome: "Abr", total: 300 },
      ],
      resumo: resumoSingle,
      ano: 2024,
      mostrarMedia: false,
      meta: "",
      metasMensais: new Map([[3, 50]]),
    });
    expect(dadosGrafico.labels).toEqual(["Fev", "Mar", "Abr"]);
    expect(dadosGrafico.meses).toEqual([2, 3, 4]);
    expect(dadosGrafico.series[0].valores).toEqual([100, null, 300]);
    expect(linhasRef[0].valores).toEqual([null, 50, null]);
  });

  it("indica que há dados", () => {
    expect(vm.temDados).toBe(true);
  });

  it("monta os cards do modo único com o total formatado", () => {
    // O card de meta está na lista mesmo sem meta definida: é ele que abriga
    // a edição do valor, e escondê-lo tirava o controle de quem ainda não
    // tinha meta nenhuma.
    expect(vm.cards.map((c) => c.id)).toEqual([
      "total",
      "meta",
      "media",
      "variacao",
      "extremos",
      "projecao",
    ]);
    expect(vm.cards[0].titulo).toBe("Total Vendido");
    expect(vm.cards[0].valor).toContain("300");
  });

  it("entrega a série dos meses no card de total, para o sparkline", () => {
    expect(vm.cards[0].serie).toEqual([100, 200]);
  });

  it("deixa o card de meta vazio e sem barra quando não há meta definida", () => {
    const cardMeta = vm.cards.find((c) => c.id === "meta");
    expect(cardMeta.valor).toBe("—");
    expect(cardMeta.progresso).toBeNull();
    expect(cardMeta.rodape).toBeNull();
  });

  it("repassa os controles de edição da meta ao card", () => {
    const edicaoMeta = { editando: false, texto: "", onAbrir: () => {} };
    const comEdicao = construirVisualizacao({
      comparar: false,
      comparativo: { labels: [], series: [] },
      vendasFiltradas,
      resumo: resumoSingle,
      ano: 2024,
      mostrarMedia: false,
      meta: "",
      edicaoMeta,
    });
    const cardMeta = comEdicao.cards.find((c) => c.id === "meta");
    expect(cardMeta.edicao).toMatchObject(edicaoMeta);
    // Sem meta, não há percentual a exibir no lugar do botão de edição.
    expect(cardMeta.edicao.valorExibido).toBeNull();
  });

  it("preenche o card '% da Meta' com barra de progresso quando há meta", () => {
    const comMeta = construirVisualizacao({
      comparar: false,
      comparativo: { labels: [], series: [] },
      vendasFiltradas,
      resumo: resumoSingle, // total 300
      ano: 2024,
      mostrarMedia: false,
      meta: "600",
    });
    const cardMeta = comMeta.cards.find((c) => c.id === "meta");
    expect(cardMeta).toBeTruthy();
    // 300 / 600 = 50%
    expect(cardMeta.valor).toContain("50,0");
    expect(cardMeta.progresso).toEqual({ percentual: 50, atingida: false });
  });

  it("monta o gráfico com labels dos meses e a série do ano", () => {
    expect(vm.dadosGrafico.labels).toEqual(["Jan", "Fev"]);
    expect(vm.dadosGrafico.series[0].label).toBe("Vendas 2024");
    expect(vm.dadosGrafico.series[0].valores).toEqual([100, 200]);
  });

  it("monta a tabela detalhada com uma linha por mês", () => {
    expect(vm.tabela.linhas).toHaveLength(2);
  });

  it("deixa a variação da tabela vazia quando falta o mês anterior", () => {
    const { tabela } = construirVisualizacao({
      comparar: false,
      comparativo: { labels: [], series: [] },
      vendasFiltradas: [...vendasFiltradas, { mes: 4, nome: "Abr", total: 400 }],
      resumo: resumoSingle,
      ano: 2024,
      mostrarMedia: false,
      meta: "",
    });
    expect(tabela.linhas.map((l) => l.variacao)).toEqual([null, 100, null]);
  });

  it("não gera linhas de referência sem média/meta", () => {
    expect(vm.linhasRef).toEqual([]);
  });

  it("mantém 'projecao' fora quando não há o que projetar", () => {
    const semDados = construirVisualizacao({
      comparar: false,
      comparativo: { labels: [], series: [] },
      vendasFiltradas: [],
      resumo: { total: 0, media: 0, melhorMes: null, piorMes: null, qtdMeses: 0, variacao: null, tendencia: "estavel" },
      ano: 2024,
      mostrarMedia: false,
      meta: "",
    });
    expect(semDados.cards.map((c) => c.id)).toEqual([
      "total",
      "meta",
      "media",
      "variacao",
      "extremos",
    ]);
  });

  it("não gera delta YoY sem ano anterior", () => {
    expect(vm.cards[0].delta).toBeNull();
  });

  it("gera delta YoY nos cards de total e média quando há ano anterior", () => {
    const comAnterior = construirVisualizacao({
      comparar: false,
      comparativo: { labels: [], series: [] },
      vendasFiltradas,
      resumo: resumoSingle, // total 300, media 150
      resumoAnterior: { total: 200, media: 100 },
      ano: 2024,
      mostrarMedia: false,
      meta: "",
    });
    // total: (300-200)/200 = +50%; média: (150-100)/100 = +50%
    expect(comAnterior.cards[0].delta).toEqual({
      valor: 50,
      referencia: "vs 2023",
    });
    expect(comAnterior.cards.find((c) => c.id === "media").delta.valor).toBeCloseTo(50);
  });
});

describe("construirVisualizacao — metas mensais (modo único)", () => {
  const construir = (metasMensais) =>
    construirVisualizacao({
      comparar: false,
      comparativo: { labels: [], series: [] },
      vendasFiltradas,
      resumo: resumoSingle,
      ano: 2024,
      mostrarMedia: false,
      meta: "",
      metasMensais,
    });

  it("adiciona a linha de alvo 'Meta mensal' alinhada aos meses", () => {
    const vm = construir(new Map([[1, 120], [2, 150]]));
    const linha = vm.linhasRef.find((l) => l.label === "Meta mensal");
    expect(linha).toBeTruthy();
    expect(linha.valores).toEqual([120, 150]);
  });

  it("deixa lacuna (null) nos meses sem meta", () => {
    const vm = construir(new Map([[2, 150]]));
    const linha = vm.linhasRef.find((l) => l.label === "Meta mensal");
    expect(linha.valores).toEqual([null, 150]);
  });

  it("acrescenta colunas Meta e Atingido com o % na tabela", () => {
    const vm = construir(new Map([[1, 200], [2, 100]]));
    expect(vm.tabela.colunas.map((c) => c.chave)).toEqual([
      "mes",
      "total",
      "meta",
      "atingido",
      "variacao",
    ]);
    // Jan: 100/200 = 50%; Fev: 200/100 = 200%
    expect(vm.tabela.linhas[0]).toMatchObject({ meta: 200, atingido: 50 });
    expect(vm.tabela.linhas[1]).toMatchObject({ meta: 100, atingido: 200 });
  });

  it("não altera a tabela quando não há metas mensais", () => {
    const vm = construir(new Map());
    expect(vm.tabela.colunas.map((c) => c.chave)).toEqual([
      "mes",
      "total",
      "variacao",
    ]);
  });
});

describe("construirVisualizacao — extremos, situação da meta e trimestres", () => {
  const construir = (over) =>
    construirVisualizacao({
      comparar: false,
      comparativo: { labels: [], series: [] },
      vendasFiltradas,
      resumo: resumoSingle,
      ano: 2024,
      mostrarMedia: false,
      meta: "",
      ...over,
    });

  it("reúne melhor e pior mês num card", () => {
    const linhas = construir().cards.find((c) => c.id === "extremos").linhas;
    expect(linhas.map((l) => [l.rotulo, l.texto.slice(0, 3)])).toEqual([
      ["Melhor", "Fev"],
      ["Pior", "Jan"],
    ]);
  });

  it("mostra só uma linha quando há um único mês", () => {
    const unico = { mes: 1, nome: "Jan", total: 100 };
    const { cards } = construir({
      resumo: { ...resumoSingle, melhorMes: unico, piorMes: unico },
    });
    expect(cards.find((c) => c.id === "extremos").linhas).toHaveLength(1);
  });

  it("classifica cada mês frente à meta", () => {
    // 1800 / 12 = 150 por mês: Jan (100) fica abaixo, Fev (200) atinge.
    const { dadosGrafico } = construir({ meta: 1800 });
    expect(dadosGrafico.series[0].situacoes).toEqual(["abaixo", "atingida"]);
  });

  it("não marca como abaixo o mês que ainda está em andamento", () => {
    const { dadosGrafico } = construir({
      metasMensais: new Map([[1, 50], [2, 999]]),
      hoje: new Date(2024, 1, 10),
    });
    expect(dadosGrafico.series[0].situacoes).toEqual(["atingida", null]);
  });

  it("não classifica nada sem meta", () => {
    expect(construir().dadosGrafico.series[0].situacoes).toBeNull();
  });

  it("agrupa por trimestre na rosca", () => {
    const { dadosGrafico, tituloGrafico } = construir({
      tipo: "pie",
      vendasFiltradas: [
        { mes: 2, nome: "Fev", total: 100 },
        { mes: 3, nome: "Mar", total: 200 },
        { mes: 7, nome: "Jul", total: 100 },
      ],
    });
    expect(dadosGrafico.labels).toEqual([
      "1º tri (Fev–Mar) · 75,0%",
      "3º tri (Jul) · 25,0%",
    ]);
    expect(dadosGrafico.series[0].valores).toEqual([300, 100]);
    expect(tituloGrafico).toBe("Vendas por trimestre · 2024");
  });
});

describe("aplicarConfigCards", () => {
  const cards = [
    { id: "total", titulo: "Total" },
    { id: "media", titulo: "Média" },
    { id: "melhorMes", titulo: "Melhor" },
    { id: "variacao", titulo: "Variação" },
  ];

  it("oculta os cards listados em cardsOcultos", () => {
    const out = aplicarConfigCards(cards, {
      ordemCards: ["total", "media", "melhorMes", "variacao"],
      cardsOcultos: ["media", "variacao"],
    });
    expect(out.map((c) => c.id)).toEqual(["total", "melhorMes"]);
  });

  it("reordena conforme ordemCards", () => {
    const out = aplicarConfigCards(cards, {
      ordemCards: ["variacao", "total", "melhorMes", "media"],
      cardsOcultos: [],
    });
    expect(out.map((c) => c.id)).toEqual([
      "variacao",
      "total",
      "melhorMes",
      "media",
    ]);
  });

  it("joga cards sem posição definida para o fim, preservando a ordem", () => {
    const out = aplicarConfigCards(cards, {
      ordemCards: ["melhorMes"],
      cardsOcultos: [],
    });
    expect(out.map((c) => c.id)).toEqual([
      "melhorMes",
      "total",
      "media",
      "variacao",
    ]);
  });

  it("gera linhas de referência de média e meta quando pedido", () => {
    const comLinhas = construirVisualizacao({
      comparar: false,
      comparativo: { labels: [], series: [] },
      vendasFiltradas,
      resumo: resumoSingle,
      ano: 2024,
      mostrarMedia: true,
      meta: "500",
    });
    const labels = comLinhas.linhasRef.map((l) => l.label);
    expect(labels).toEqual(["Média", "Meta anual ÷ 12"]);
    // Parcela mensal, na mesma escala das barras.
    expect(comLinhas.linhasRef[1].valor).toBeCloseTo(500 / 12);
  });
});

describe("construirVisualizacao — modo comparativo", () => {
  const comparativo = {
    labels: Array.from({ length: 12 }, (_, i) => `M${i + 1}`),
    series: [
      { ano: 2023, valores: Array(12).fill(0) },
      { ano: 2024, valores: [10, ...Array(11).fill(0)] },
    ],
  };

  const vm = construirVisualizacao({
    comparar: true,
    comparativo,
    vendasFiltradas: [],
    resumo: resumoSingle,
    ano: 2024,
    mostrarMedia: false,
    meta: "",
  });

  it("tem dados quando ao menos uma série tem valor positivo", () => {
    expect(vm.temDados).toBe(true);
  });

  it("desenha os meses sem venda como lacuna", () => {
    expect(vm.dadosGrafico.series[1].valores).toEqual([10, ...Array(11).fill(null)]);
  });

  it("cria um card de total por ano", () => {
    expect(vm.cards).toHaveLength(2);
    expect(vm.cards[0].titulo).toBe("Total 2023");
    expect(vm.cards[1].titulo).toBe("Total 2024");
  });

  it("exibe a variação YoY (delta) do servidor no card de cada ano", () => {
    const vmVar = construirVisualizacao({
      comparar: true,
      comparativo: {
        labels: comparativo.labels,
        series: [
          { ano: 2023, valores: Array(12).fill(0), total: 0, variacao: null },
          { ano: 2024, valores: [10, ...Array(11).fill(0)], total: 10, variacao: 25 },
        ],
      },
      vendasFiltradas: [],
      resumo: resumoSingle,
      ano: 2024,
      mostrarMedia: false,
      meta: "",
    });
    expect(vmVar.cards[0].delta).toBeNull(); // sem base de comparação
    expect(vmVar.cards[1].delta).toEqual({ valor: 25, referencia: "vs 2023" });
  });

  it.each([
    [3, "vs 2023 (Jan–Mar)"],
    [1, "vs 2023 (Jan)"],
    [12, "vs 2023"],
  ])("indica o recorte da variação até o mês %d", (mesFinalComparado, referencia) => {
    const { cards } = construirVisualizacao({
      comparar: true,
      comparativo: {
        labels: comparativo.labels,
        series: [
          { ano: 2024, valores: Array(12).fill(1), total: 12, variacao: 5, mesFinalComparado },
        ],
      },
      vendasFiltradas: [],
      resumo: resumoSingle,
      ano: 2024,
      mostrarMedia: false,
      meta: "",
    });
    expect(cards[0].delta.referencia).toBe(referencia);
  });

  it("monta a tabela com uma coluna de mês + uma por ano", () => {
    expect(vm.tabela.colunas.map((c) => c.chave)).toEqual(["mes", "a2023", "a2024"]);
  });

  it("rotula série sem ano como 'Sem ano'", () => {
    const vmSemAno = construirVisualizacao({
      comparar: true,
      comparativo: {
        labels: comparativo.labels,
        series: [{ ano: 0, valores: [5, ...Array(11).fill(0)] }],
      },
      vendasFiltradas: [],
      resumo: resumoSingle,
      ano: 0,
      mostrarMedia: false,
      meta: "",
    });
    expect(vmSemAno.cards[0].titulo).toBe("Total Sem ano");
  });
});

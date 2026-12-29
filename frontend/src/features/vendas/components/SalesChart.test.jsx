import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import SalesChart from "./SalesChart";
import { ThemeProvider } from "@/context/ThemeProvider";

const LABELS = ["Jan", "Fev", "Mar"];
const SERIE = { label: "Vendas 2024", valores: [100, 250, 300], cor: "#4bc0c0" };

const renderizar = (props = {}) =>
  render(
    <ThemeProvider>
      <SalesChart labels={LABELS} series={[SERIE]} tipo="bar" {...props} />
    </ThemeProvider>
  );

describe("SalesChart — alternativa acessível ao canvas", () => {
  it("descreve o gráfico para quem não enxerga o canvas", () => {
    renderizar({ titulo: "Vendas por mês · 2024" });

    // Um <canvas> é uma imagem opaca: sem role/aria-label o leitor de tela
    // anunciaria apenas "gráfico", sem nada do conteúdo.
    const grafico = screen.getByRole("img");
    expect(grafico).toHaveAccessibleName(/Vendas por mês · 2024/);
    expect(grafico).toHaveAccessibleName(/3 períodos/);
    expect(grafico).toHaveAccessibleName(/série Vendas 2024/);
  });

  it("menciona as linhas de referência na descrição", () => {
    renderizar({
      linhas: [{ label: "Meta anual", valor: 5000, cor: "#ef4444" }],
    });
    expect(screen.getByRole("img")).toHaveAccessibleName(
      /linha de referência Meta anual/
    );
  });

  it("publica os mesmos números como tabela para tecnologia assistiva", () => {
    renderizar({ titulo: "Vendas por mês" });

    const tabela = screen.getByRole("table");
    expect(within(tabela).getByText("R$ 100,00")).toBeInTheDocument();
    expect(within(tabela).getByText("R$ 250,00")).toBeInTheDocument();
    expect(within(tabela).getByText("R$ 300,00")).toBeInTheDocument();

    // Uma linha por período, com o mês como cabeçalho da linha.
    expect(within(tabela).getAllByRole("row")).toHaveLength(LABELS.length + 1);
    expect(
      within(tabela).getByRole("rowheader", { name: "Fev" })
    ).toBeInTheDocument();
  });

  it("anuncia o período sem venda em vez de R$ 0,00", () => {
    renderizar({ series: [{ ...SERIE, valores: [100, null, 300] }] });
    const tabela = screen.getByRole("table");
    expect(within(tabela).getByText("Sem venda")).toBeInTheDocument();
    expect(within(tabela).queryByText("R$ 0,00")).not.toBeInTheDocument();
  });

  it("diz em texto quais meses atingiram a meta, além da cor", () => {
    renderizar({
      series: [{ ...SERIE, situacoes: ["abaixo", "atingida", null] }],
    });
    const linhas = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    expect(linhas[0]).toHaveTextContent("Abaixo da meta");
    expect(linhas[1]).toHaveTextContent("Meta atingida");
    expect(linhas[2]).toHaveTextContent("—");
    expect(screen.getByText("Em andamento ou sem meta")).toBeInTheDocument();
  });

  it("traz uma coluna por série no modo comparativo", () => {
    renderizar({
      series: [
        SERIE,
        { label: "Vendas 2023", valores: [50, 60, 70], cor: "#36a2eb" },
      ],
    });

    const tabela = screen.getByRole("table");
    expect(
      within(tabela).getByRole("columnheader", { name: "Vendas 2024" })
    ).toBeInTheDocument();
    expect(
      within(tabela).getByRole("columnheader", { name: "Vendas 2023" })
    ).toBeInTheDocument();
  });

  it("mantém a tabela fora da visão, sem escondê-la da leitura", () => {
    renderizar();
    // display:none removeria também do leitor de tela; a classe usa a técnica
    // de recorte, que mantém o conteúdo acessível.
    expect(screen.getByRole("table")).toHaveClass("sr-only");
  });
});

describe("SalesChart — título", () => {
  it("renderiza o título em HTML, não dentro do canvas", () => {
    renderizar({ titulo: "Comparativo anual" });
    // Texto desenhado no canvas fica borrado em telas de alta densidade.
    expect(
      screen.getByRole("heading", { name: "Comparativo anual" })
    ).toBeInTheDocument();
  });

  it("não renderiza cabeçalho quando não há título", () => {
    renderizar();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });
});

describe("SalesChart — drill-down", () => {
  it("não quebra a renderização ao habilitar o drill-down", () => {
    const aoSelecionar = vi.fn();
    renderizar({ onSelecionarPonto: aoSelecionar });
    // O clique real acontece dentro do canvas, fora do alcance do jsdom; aqui
    // garantimos apenas que habilitar o drill-down não quebra a renderização
    // nem a alternativa acessível.
    expect(screen.getByRole("img")).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
  });
});

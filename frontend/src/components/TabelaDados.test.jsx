import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TabelaDados from "./TabelaDados";
import { formatarReal } from "@/features/vendas/utils/vendas";

const COLUNAS = [
  { chave: "mes", rotulo: "Mês" },
  {
    chave: "valor",
    rotulo: "Valor",
    alinhamento: "right",
    total: "soma",
    formato: (v) => formatarReal(v),
  },
];

const LINHAS = [
  { _id: "a", mes: "Jan", valor: 100 },
  { _id: "b", mes: "Fev", valor: 250 },
  { _id: "c", mes: "Mar", valor: 150 },
];

const renderizar = (props = {}) =>
  render(<TabelaDados colunas={COLUNAS} linhas={LINHAS} {...props} />);

describe("TabelaDados — rodapé de totais", () => {
  it("soma as colunas marcadas e exibe no rodapé", () => {
    renderizar();
    const rodape = screen.getByRole("table").querySelector("tfoot");
    // 100 + 250 + 150 — antes era uma conta de cabeça sobre o que já estava
    // na tela.
    expect(within(rodape).getByText("R$ 500,00")).toBeInTheDocument();
    expect(within(rodape).getByText("Total")).toBeInTheDocument();
  });

  it("não cria rodapé quando nenhuma coluna pede soma", () => {
    renderizar({ colunas: [{ chave: "mes", rotulo: "Mês" }] });
    expect(screen.getByRole("table").querySelector("tfoot")).toBeNull();
  });

  it("não cria rodapé quando não há linhas", () => {
    renderizar({ linhas: [] });
    expect(screen.getByRole("table").querySelector("tfoot")).toBeNull();
  });
});

describe("TabelaDados — seleção múltipla", () => {
  // Modo controlado (como a tela de gestão usa): as linhas ficam na ordem
  // recebida, em vez de passarem pela ordenação interna da tabela.
  const comSelecao = (ids = [], extra = {}) => {
    const props = {
      ids,
      onAlternar: vi.fn(),
      onAlternarTodos: vi.fn(),
      ...extra,
    };
    renderizar({
      selecao: props,
      ordenacao: { campo: "mes", ascendente: true },
      onOrdenar: vi.fn(),
    });
    return props;
  };

  it("não mostra caixas de seleção sem a prop", () => {
    renderizar();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("mostra uma caixa por linha mais a do cabeçalho", () => {
    comSelecao();
    expect(screen.getAllByRole("checkbox")).toHaveLength(LINHAS.length + 1);
  });

  it("avisa qual linha foi marcada", async () => {
    const { onAlternar } = comSelecao();
    await userEvent.click(
      screen.getByRole("checkbox", { name: "Selecionar registro 2" })
    );
    expect(onAlternar).toHaveBeenCalledWith("b");
  });

  it("marca a caixa das linhas já selecionadas", () => {
    comSelecao(["b"]);
    expect(
      screen.getByRole("checkbox", { name: "Selecionar registro 2" })
    ).toBeChecked();
  });

  it("deixa a caixa do cabeçalho indeterminada numa seleção parcial", () => {
    comSelecao(["b"]);
    const todos = screen.getByRole("checkbox", {
      name: /Selecionar todos/,
    });
    expect(todos.indeterminate).toBe(true);
    expect(todos).not.toBeChecked();
  });

  it("marca a caixa do cabeçalho quando tudo está selecionado", () => {
    comSelecao(["a", "b", "c"]);
    const todos = screen.getByRole("checkbox", { name: /Selecionar todos/ });
    expect(todos).toBeChecked();
    expect(todos.indeterminate).toBe(false);
  });

  it("entrega as linhas em tela ao alternar todos", async () => {
    const { onAlternarTodos } = comSelecao();
    await userEvent.click(
      screen.getByRole("checkbox", { name: /Selecionar todos/ })
    );
    expect(onAlternarTodos).toHaveBeenCalledWith(LINHAS);
  });
});

describe("TabelaDados — rótulos para o layout de cartões", () => {
  it("guarda o nome da coluna em cada célula", () => {
    renderizar();
    // Abaixo de 520px a tabela vira cartões e o CSS lê este atributo para
    // mostrar o nome da coluna ao lado do valor.
    const celula = screen.getByText("Fev");
    expect(celula).toHaveAttribute("data-rotulo", "Mês");
  });
});

describe("TabelaDados — grupos", () => {
  it("abre cada sequência com uma linha de grupo", () => {
    renderizar({
      colunas: [
        { chave: "mes", rotulo: "Mês", grupo: (chave) => `Grupo ${chave}` },
        COLUNAS[1],
      ],
      linhas: [
        { ...LINHAS[0], ano: 2 },
        { ...LINHAS[1], ano: 2 },
        { ...LINHAS[2], ano: 1 },
      ],
      ordenacao: { campo: "mes", ascendente: true },
      onOrdenar: vi.fn(),
      agruparPor: (linha) => linha.ano,
    });
    const textos = screen.getAllByRole("row").map((l) => l.textContent);
    expect(textos[1]).toBe("Grupo 2");
    expect(textos[4]).toBe("Grupo 1");
    expect(textos.filter((t) => t.startsWith("Grupo"))).toHaveLength(2);
  });
});

describe("TabelaDados — aria-sort", () => {
  it("anuncia a coluna e a direção da ordenação", async () => {
    renderizar();
    const mes = screen.getByRole("columnheader", { name: "Mês" });
    const valor = screen.getByRole("columnheader", { name: "Valor" });
    expect(mes).toHaveAttribute("aria-sort", "ascending");
    expect(valor).not.toHaveAttribute("aria-sort");

    await userEvent.click(within(valor).getByRole("button"));
    await userEvent.click(within(valor).getByRole("button"));
    expect(valor).toHaveAttribute("aria-sort", "descending");
    expect(mes).not.toHaveAttribute("aria-sort");
  });
});

describe("TabelaDados — ordenação interna", () => {
  it("ordena pela coluna clicada e inverte ao reclicar", async () => {
    renderizar();

    await userEvent.click(screen.getByRole("button", { name: /Valor/ }));
    let linhas = screen.getAllByRole("row").slice(1, 4);
    expect(within(linhas[0]).getByText("Jan")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Valor/ }));
    linhas = screen.getAllByRole("row").slice(1, 4);
    expect(within(linhas[0]).getByText("Fev")).toBeInTheDocument();
  });
});

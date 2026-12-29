import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MetasMensaisEditor from "./MetasMensaisEditor";

const criar = (over = {}) => {
  const mensais = new Map([[1, { _id: "a1", ano: 2024, mes: 1, valor: 500 }]]);
  const props = {
    ano: 2024,
    mensais,
    onSalvar: vi.fn(),
    salvando: false,
    onCancelar: vi.fn(),
    ...over,
  };
  render(<MetasMensaisEditor {...props} />);
  return props;
};

describe("MetasMensaisEditor", () => {
  it("renderiza os 12 meses e pré-preenche as metas salvas formatadas", () => {
    criar();
    expect(screen.getByLabelText("Jan")).toHaveValue("500,00");
    expect(screen.getByLabelText("Fev")).toHaveValue(""); // sem meta
    expect(screen.getAllByRole("textbox")).toHaveLength(12);
  });

  it("envia apenas os meses alterados, já como número", async () => {
    const { onSalvar } = criar();
    await userEvent.type(screen.getByLabelText("Fev"), "300");
    await userEvent.click(screen.getByRole("button", { name: /Salvar metas/ }));
    expect(onSalvar).toHaveBeenCalledWith([{ ano: 2024, mes: 2, valor: 300 }]);
  });

  it("marca remoção (valor null) quando limpa uma meta existente", async () => {
    const { onSalvar } = criar();
    await userEvent.clear(screen.getByLabelText("Jan"));
    await userEvent.click(screen.getByRole("button", { name: /Salvar metas/ }));
    expect(onSalvar).toHaveBeenCalledWith([{ ano: 2024, mes: 1, valor: null }]);
  });

  it("trata 0 como remoção da meta do mês", async () => {
    const { onSalvar } = criar();
    const jan = screen.getByLabelText("Jan");
    await userEvent.clear(jan);
    await userEvent.type(jan, "0");
    await userEvent.click(screen.getByRole("button", { name: /Salvar metas/ }));
    expect(onSalvar).toHaveBeenCalledWith([{ ano: 2024, mes: 1, valor: null }]);
  });

  it.each(["abc", "-50"])("recusa %s em vez de remover a meta", async (texto) => {
    const { onSalvar } = criar();
    const jan = screen.getByLabelText("Jan");
    await userEvent.clear(jan);
    await userEvent.type(jan, texto);
    await userEvent.click(screen.getByRole("button", { name: /Salvar metas/ }));

    expect(onSalvar).not.toHaveBeenCalled();
    expect(screen.getByText("Valor inválido.")).toBeInTheDocument();
    expect(jan).toHaveFocus();

    await userEvent.clear(jan);
    expect(screen.queryByText("Valor inválido.")).not.toBeInTheDocument();
  });

  it("mantém o erro quando outro campo só é formatado ao perder o foco", async () => {
    criar();
    await userEvent.type(screen.getByLabelText("Fev"), "abc");
    await userEvent.type(screen.getByLabelText("Mar"), "300{Enter}");
    expect(screen.getByLabelText("Mar")).toHaveValue("300,00");
    expect(screen.getByLabelText("Fev")).toHaveAttribute("aria-invalid", "true");
  });

  it("marca o mês recusado pelo servidor", async () => {
    criar({ onSalvar: vi.fn().mockResolvedValue({ campos: { 2: "Valor recusado." } }) });
    await userEvent.type(screen.getByLabelText("Fev"), "300");
    await userEvent.click(screen.getByRole("button", { name: /Salvar metas/ }));

    expect(await screen.findByText("Valor recusado.")).toBeInTheDocument();
    expect(screen.getByLabelText("Fev")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Fev")).toHaveFocus();
    expect(screen.getByLabelText("Jan")).toHaveAttribute("aria-invalid", "false");
  });

  it("não envia nada quando nada muda", async () => {
    const { onSalvar } = criar();
    await userEvent.click(screen.getByRole("button", { name: /Salvar metas/ }));
    expect(onSalvar).toHaveBeenCalledWith([]);
  });

  it("não considera alteração uma meta apenas reescrita em outro formato", async () => {
    // "500", "500,00" e "500.00" são a mesma meta: o diff compara números,
    // não o texto digitado.
    const { onSalvar } = criar();
    const jan = screen.getByLabelText("Jan");
    await userEvent.clear(jan);
    await userEvent.type(jan, "500");
    await userEvent.click(screen.getByRole("button", { name: /Salvar metas/ }));
    expect(onSalvar).toHaveBeenCalledWith([]);
  });

  it("formata o valor digitado ao sair do campo", async () => {
    criar();
    const fev = screen.getByLabelText("Fev");
    await userEvent.type(fev, "12000");
    await userEvent.tab();
    expect(fev).toHaveValue("12.000,00");
  });
});

describe("MetasMensaisEditor — ações rápidas", () => {
  const metasAnteriores = new Map([
    [1, { _id: "m1", ano: 2023, mes: 1, valor: 800 }],
    [2, { _id: "m2", ano: 2023, mes: 2, valor: 900 }],
  ]);

  const realizado = new Map([
    [1, 1000],
    [3, 2000],
  ]);

  it("não oferece dividir a meta anual quando não há meta anual", () => {
    criar({ metaAnual: null });
    expect(
      screen.queryByRole("button", { name: /Dividir a meta anual/ })
    ).not.toBeInTheDocument();
  });

  it("divide a meta anual igualmente pelos doze meses", async () => {
    criar({ metaAnual: 120000 });
    await userEvent.click(
      screen.getByRole("button", { name: /Dividir a meta anual/ })
    );
    expect(screen.getByLabelText("Jan")).toHaveValue("10.000,00");
    expect(screen.getByLabelText("Dez")).toHaveValue("10.000,00");
  });

  it("copia as metas do ano anterior, deixando vazios os meses sem meta", async () => {
    criar({ metasAnoAnterior: metasAnteriores });
    await userEvent.click(
      screen.getByRole("button", { name: /Copiar metas de 2023/ })
    );
    expect(screen.getByLabelText("Jan")).toHaveValue("800,00");
    expect(screen.getByLabelText("Fev")).toHaveValue("900,00");
    expect(screen.getByLabelText("Mar")).toHaveValue("");
  });

  it("sugere o realizado do ano anterior com 10% a mais", async () => {
    criar({ realizadoAnterior: realizado });
    await userEvent.click(
      screen.getByRole("button", { name: /Realizado de 2023 \+10%/ })
    );
    expect(screen.getByLabelText("Jan")).toHaveValue("1.100,00");
    expect(screen.getByLabelText("Mar")).toHaveValue("2.200,00");
    // Mês sem venda no ano anterior não vira meta chutada.
    expect(screen.getByLabelText("Fev")).toHaveValue("");
  });

  it("usa o percentual de crescimento escolhido", async () => {
    const { onSalvar } = criar({ realizadoAnterior: realizado });
    const campo = screen.getByLabelText("Crescimento (%)");
    await userEvent.clear(campo);
    expect(screen.getByRole("button", { name: /Realizado de 2023/ })).toBeDisabled();

    await userEvent.type(campo, "25{Enter}");
    expect(screen.getByLabelText("Jan")).toHaveValue("1.250,00");
    expect(
      screen.getByRole("button", { name: /Realizado de 2023 \+25%/ })
    ).toBeEnabled();
    // Enter aplica a sugestão, sem salvar o formulário.
    expect(onSalvar).not.toHaveBeenCalled();
  });

  it("avisa quando a soma das mensais difere da anual", async () => {
    criar({ metaAnual: 1200 }); // só Jan preenchido, com 500
    expect(screen.getByRole("status")).toHaveTextContent(/700,00\s+abaixo/);

    await userEvent.type(screen.getByLabelText("Fev"), "900");
    expect(screen.getByRole("status")).toHaveTextContent(/200,00\s+acima/);
  });

  it("divide a anual sem perder centavos", async () => {
    criar({ metaAnual: 100000 });
    await userEvent.click(
      screen.getByRole("button", { name: /Dividir a meta anual/ })
    );
    expect(screen.getByLabelText("Jan")).toHaveValue("8.333,33");
    expect(screen.getByLabelText("Dez")).toHaveValue("8.333,37");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("limpa os doze campos", async () => {
    criar();
    await userEvent.click(screen.getByRole("button", { name: /Limpar tudo/ }));
    expect(screen.getByLabelText("Jan")).toHaveValue("");
  });

  it("apenas preenche os campos — nada é salvo antes de confirmar", async () => {
    const { onSalvar } = criar({ metaAnual: 120000 });
    await userEvent.click(
      screen.getByRole("button", { name: /Dividir a meta anual/ })
    );
    // A ação rápida é um ponto de partida: dá para ajustar meses antes de
    // salvar.
    expect(onSalvar).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: /Salvar metas/ }));
    expect(onSalvar).toHaveBeenCalled();
    const [alteracoes] = onSalvar.mock.calls[0];
    // Jan já valia 500; passou a 10.000 — entra no diff como alteração.
    expect(alteracoes).toContainEqual({ ano: 2024, mes: 1, valor: 10000 });
  });

  it("esconde as ações sem base para calcular", () => {
    criar({ metaAnual: null, metasAnoAnterior: new Map(), realizadoAnterior: new Map() });
    // Sobra só "Limpar tudo", que não depende de dado nenhum.
    expect(screen.getByRole("button", { name: /Limpar tudo/ })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Copiar metas/ })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Realizado de/ })
    ).not.toBeInTheDocument();
  });
});

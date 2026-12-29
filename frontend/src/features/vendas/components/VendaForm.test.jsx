import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import VendaForm from "./VendaForm";
import { renderComProviders } from "@/test/utils";

const anoAtual = new Date().getFullYear();
const mesAtual = new Date().getMonth() + 1;

// O formulário consulta os lançamentos do mês para avisar sobre duplicidade;
// por padrão respondemos "nenhum".
let lancamentos = [];

beforeEach(() => {
  lancamentos = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ dados: lancamentos, paginacao: null }),
      })
    )
  );
});

afterEach(() => vi.unstubAllGlobals());

const renderizar = (props = {}) =>
  renderComProviders(
    <VendaForm
      onSalvar={vi.fn()}
      onCancelar={vi.fn()}
      salvando={false}
      {...props}
    />
  );

const campoValor = () => screen.getByLabelText("Valor vendido (R$)");

describe("VendaForm (validação inline)", () => {
  it("mantém o envio desabilitado até o valor ser preenchido", async () => {
    renderizar();
    const enviar = screen.getByRole("button", { name: "Adicionar" });
    expect(enviar).toBeDisabled();

    await userEvent.type(campoValor(), "500");
    expect(enviar).toBeEnabled();
  });

  it("envia os dados convertidos para número quando válido", async () => {
    const onSalvar = vi.fn();
    renderizar({ onSalvar });

    await userEvent.type(campoValor(), "999,90");
    await userEvent.click(screen.getByRole("button", { name: "Adicionar" }));

    expect(onSalvar).toHaveBeenCalledWith({
      mes: mesAtual, // abre no mês corrente
      ano: anoAtual,
      valorVendido: 999.9,
    });
  });

  it("mostra erro e bloqueia o envio com ano fora do intervalo", async () => {
    const onSalvar = vi.fn();
    renderizar({ onSalvar });

    await userEvent.type(campoValor(), "500");
    const ano = screen.getByLabelText("Ano");
    await userEvent.clear(ano);
    await userEvent.type(ano, "1999");
    await userEvent.tab(); // blur → revela o erro do campo

    expect(screen.getByText(/entre 2000/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Adicionar" })).toBeDisabled();
    expect(onSalvar).not.toHaveBeenCalled();
  });
});

describe("VendaForm — campos recusados pelo servidor", () => {
  it("marca o campo, leva o foco a ele e limpa ao corrigir", async () => {
    const mensagem = "Use no máximo duas casas decimais.";
    renderizar({
      onSalvar: vi.fn().mockResolvedValue({
        ok: false,
        campos: { valorVendido: mensagem },
      }),
    });
    await userEvent.type(campoValor(), "10");
    await userEvent.click(screen.getByRole("button", { name: "Adicionar" }));

    expect(await screen.findByText(mensagem)).toBeInTheDocument();
    expect(campoValor()).toHaveAttribute("aria-invalid", "true");
    expect(campoValor()).toHaveFocus();
    expect(screen.getByLabelText("Mês")).toHaveAttribute("aria-invalid", "false");

    await userEvent.type(campoValor(), "1");
    expect(screen.queryByText(mensagem)).not.toBeInTheDocument();
  });
});

describe("VendaForm — salvar e adicionar outro", () => {
  const preencher = async (mes, ano) => {
    await userEvent.selectOptions(screen.getByLabelText("Mês"), String(mes));
    await userEvent.clear(screen.getByLabelText("Ano"));
    await userEvent.type(screen.getByLabelText("Ano"), String(ano));
    await userEvent.type(campoValor(), "500");
    await userEvent.click(
      screen.getByRole("button", { name: "Salvar e adicionar outro" })
    );
  };

  it.each([
    [3, 2020, "4", 2020],
    [12, 2020, "1", 2021], // vira o ano
  ])("depois de %d/%d, prepara o mês seguinte", async (mes, ano, proxMes, proxAno) => {
    const onSalvar = vi.fn().mockResolvedValue({ ok: true });
    renderizar({ onSalvar });
    await preencher(mes, ano);

    expect(onSalvar).toHaveBeenCalledWith(
      { mes, ano, valorVendido: 500 },
      { continuar: true }
    );
    expect(screen.getByLabelText("Mês")).toHaveValue(proxMes);
    expect(screen.getByLabelText("Ano")).toHaveValue(proxAno);
    expect(campoValor()).toHaveValue("");
    expect(campoValor()).toHaveFocus();
  });

  it("mantém o que foi digitado quando o salvamento falha", async () => {
    renderizar({ onSalvar: vi.fn().mockResolvedValue({ ok: false }) });
    await preencher(3, 2020);
    expect(screen.getByLabelText("Mês")).toHaveValue("3");
    expect(campoValor()).toHaveValue("500,00");
  });

  it("não aparece na edição", () => {
    renderizar({
      vendaInicial: { _id: "v1", mes: 3, ano: 2024, valorVendido: 10 },
    });
    expect(
      screen.queryByRole("button", { name: "Salvar e adicionar outro" })
    ).not.toBeInTheDocument();
  });
});

describe("VendaForm — máscara de moeda pt-BR", () => {
  it("formata o valor ao sair do campo", async () => {
    renderizar();
    await userEvent.type(campoValor(), "45000");
    await userEvent.tab();
    expect(campoValor()).toHaveValue("45.000,00");
  });

  it.each([
    ["45000", 45000],
    ["45000,50", 45000.5],
    ["45.000,50", 45000.5],
    ["1500.50", 1500.5],
    ["1.500", 1500],
  ])("interpreta %s como %d ao enviar", async (digitado, esperado) => {
    const onSalvar = vi.fn();
    renderizar({ onSalvar });

    await userEvent.type(campoValor(), digitado);
    await userEvent.click(screen.getByRole("button", { name: "Adicionar" }));

    expect(onSalvar).toHaveBeenCalledWith(
      expect.objectContaining({ valorVendido: esperado })
    );
  });

  it("pré-preenche o valor já formatado ao editar", () => {
    renderizar({
      vendaInicial: { _id: "v1", mes: 3, ano: 2024, valorVendido: 4200.5 },
    });
    expect(campoValor()).toHaveValue("4.200,50");
  });

  it("não apaga o que a pessoa escreveu quando o texto é inválido", async () => {
    renderizar();
    await userEvent.type(campoValor(), "abc");
    await userEvent.tab();
    // O texto permanece para a validação poder apontar o erro.
    expect(campoValor()).toHaveValue("abc");
    expect(screen.getByRole("button", { name: "Adicionar" })).toBeDisabled();
  });
});

describe("VendaForm — aviso de duplicidade", () => {
  it("não avisa nada quando o mês está livre", async () => {
    renderizar();
    await userEvent.type(campoValor(), "500");
    expect(screen.queryByText(/Já existe/)).not.toBeInTheDocument();
  });

  it("avisa que o lançamento será somado ao que já existe no mês", async () => {
    lancamentos = [{ _id: "v1", mes: 1, ano: anoAtual, valorVendido: 4200 }];
    renderizar();

    expect(await screen.findByText(/Já existe um lançamento/)).toBeInTheDocument();
    expect(screen.getByText(/R\$\s*4\.200,00/)).toBeInTheDocument();
  });

  it("oferece editar o lançamento existente em vez de criar outro", async () => {
    const existente = { _id: "v1", mes: 1, ano: anoAtual, valorVendido: 4200 };
    lancamentos = [existente];
    const onEditarExistente = vi.fn();
    renderizar({ onEditarExistente });

    await userEvent.click(
      await screen.findByRole("button", { name: /Editar o existente/ })
    );
    expect(onEditarExistente).toHaveBeenCalledWith(existente);
  });

  it("não conta como duplicata o próprio registro em edição", async () => {
    const emEdicao = { _id: "v1", mes: 1, ano: anoAtual, valorVendido: 4200 };
    lancamentos = [emEdicao];
    renderizar({ vendaInicial: emEdicao });

    // Aguarda a consulta resolver antes de concluir que nada apareceu.
    expect(await screen.findByRole("button", { name: /Salvar alterações/ }))
      .toBeInTheDocument();
    expect(screen.queryByText(/Já existe/)).not.toBeInTheDocument();
  });

  it("avisa o total quando há mais de um lançamento no mês", async () => {
    lancamentos = [
      { _id: "v1", mes: 1, ano: anoAtual, valorVendido: 1000 },
      { _id: "v2", mes: 1, ano: anoAtual, valorVendido: 500 },
    ];
    renderizar();

    expect(await screen.findByText(/2 lançamentos/)).toBeInTheDocument();
    expect(screen.getByText(/R\$\s*1\.500,00/)).toBeInTheDocument();
  });

  it("não bloqueia o envio — o domínio aceita vários lançamentos no mês", async () => {
    lancamentos = [{ _id: "v1", mes: 1, ano: anoAtual, valorVendido: 4200 }];
    const onSalvar = vi.fn();
    renderizar({ onSalvar });

    await screen.findByText(/Já existe um lançamento/);
    await userEvent.type(campoValor(), "300");
    await userEvent.click(screen.getByRole("button", { name: "Adicionar" }));

    expect(onSalvar).toHaveBeenCalledWith(
      expect.objectContaining({ valorVendido: 300 })
    );
  });
});

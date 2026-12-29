import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Modal from "./Modal";

const montar = (onFechar, aberto = true) => (
  <Modal aberto={aberto} onFechar={onFechar}>
    <input aria-label="Valor" />
  </Modal>
);

describe("Modal — foco", () => {
  it("mantém o foco no campo quando o pai renderiza com outro onFechar", () => {
    const { rerender } = render(montar(() => {}));
    const campo = screen.getByLabelText("Valor");
    campo.focus();

    rerender(montar(() => {}));
    expect(campo).toHaveFocus();
  });

  it("chama no Esc o onFechar mais recente", () => {
    const antigo = vi.fn();
    const atual = vi.fn();
    const { rerender } = render(montar(antigo));
    rerender(montar(atual));

    fireEvent.keyDown(document, { key: "Escape" });
    expect(atual).toHaveBeenCalledOnce();
    expect(antigo).not.toHaveBeenCalled();
  });

  it("devolve o foco a quem abriu ao fechar", () => {
    const tela = (aberto) => (
      <>
        <button type="button">Abrir</button>
        {montar(() => {}, aberto)}
      </>
    );
    const { rerender } = render(tela(false));
    const botao = screen.getByRole("button", { name: "Abrir" });
    botao.focus();

    rerender(tela(true));
    expect(botao).not.toHaveFocus();
    rerender(tela(false));
    expect(botao).toHaveFocus();
  });
});

describe("Modal — clique fora", () => {
  it("fecha ao clicar fora, mas não ao arrastar do campo para fora", () => {
    const onFechar = vi.fn();
    render(montar(onFechar));
    const fundo = screen.getByRole("dialog").parentElement;

    fireEvent.mouseDown(screen.getByLabelText("Valor"));
    fireEvent.click(fundo);
    expect(onFechar).not.toHaveBeenCalled();

    fireEvent.mouseDown(fundo);
    fireEvent.click(fundo);
    expect(onFechar).toHaveBeenCalledOnce();
  });
});

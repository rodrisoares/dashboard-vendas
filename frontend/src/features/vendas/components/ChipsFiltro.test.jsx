import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ChipsFiltro from "./ChipsFiltro";

const TODOS_OS_MESES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const renderizar = (props = {}) =>
  render(
    <ChipsFiltro
      comparar={false}
      ano={2024}
      mesDe={1}
      mesAte={12}
      mesesDisponiveis={TODOS_OS_MESES}
      anosComparacao={[]}
      mostrarMedia={false}
      onLimparPeriodo={vi.fn()}
      onLimparMedia={vi.fn()}
      onSairDoComparativo={vi.fn()}
      {...props}
    />
  );

describe("ChipsFiltro — modo único", () => {
  it("mostra sempre o ano em vigor", () => {
    renderizar();
    expect(screen.getByText("2024")).toBeInTheDocument();
  });

  it("não oferece remover o ano", () => {
    renderizar();
    // Sempre há um ano selecionado: um ✕ aqui não teria para onde voltar, e
    // um botão sem efeito previsível ensina a desconfiar dos outros.
    expect(
      screen.queryByRole("button", { name: /ano/i })
    ).not.toBeInTheDocument();
  });

  it("omite o chip de período quando o ano inteiro está em tela", () => {
    renderizar({ mesDe: 1, mesAte: 12 });
    expect(screen.queryByText(/Jan–Dez/)).not.toBeInTheDocument();
  });

  it("mostra o recorte de meses quando ele esconde alguma coisa", () => {
    renderizar({ mesDe: 3, mesAte: 6 });
    expect(screen.getByText("Mar–Jun")).toBeInTheDocument();
  });

  it("mostra só o mês quando o recorte é de um mês", () => {
    renderizar({ mesDe: 5, mesAte: 5 });
    expect(screen.getByText("Mai")).toBeInTheDocument();
  });

  it("compara o recorte com os meses que existem, não com Jan–Dez", () => {
    // Um ano que só tem Mar a Jun não está "recortado" ao mostrar Mar–Jun.
    renderizar({ mesesDisponiveis: [3, 4, 5, 6], mesDe: 3, mesAte: 6 });
    expect(screen.queryByText("Mar–Jun")).not.toBeInTheDocument();
  });

  it("devolve o ano inteiro ao remover o chip de período", async () => {
    const onLimparPeriodo = vi.fn();
    renderizar({ mesDe: 3, mesAte: 6, onLimparPeriodo });

    await userEvent.click(
      screen.getByRole("button", { name: /Voltar ao ano inteiro/ })
    );
    expect(onLimparPeriodo).toHaveBeenCalled();
  });

  it("mostra e desliga a linha de média", async () => {
    const onLimparMedia = vi.fn();
    renderizar({ mostrarMedia: true, onLimparMedia });

    expect(screen.getByText("Linha de média")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: /Ocultar a linha de média/ })
    );
    expect(onLimparMedia).toHaveBeenCalled();
  });
});

describe("ChipsFiltro — modo comparativo", () => {
  it("resume os anos comparados num chip só", () => {
    renderizar({ comparar: true, anosComparacao: [2023, 2024] });
    expect(screen.getByText("Comparando 2023 · 2024")).toBeInTheDocument();
  });

  it("não mostra período nem média no comparativo", () => {
    renderizar({
      comparar: true,
      anosComparacao: [2024],
      mesDe: 3,
      mesAte: 6,
      mostrarMedia: true,
    });
    expect(screen.queryByText("Mar–Jun")).not.toBeInTheDocument();
    expect(screen.queryByText("Linha de média")).not.toBeInTheDocument();
  });

  it("volta ao modo de ano único pelo ✕ do chip", async () => {
    const onSairDoComparativo = vi.fn();
    renderizar({
      comparar: true,
      anosComparacao: [2023, 2024],
      onSairDoComparativo,
    });

    await userEvent.click(
      screen.getByRole("button", { name: /Voltar ao modo de ano único/ })
    );
    expect(onSairDoComparativo).toHaveBeenCalled();
  });
});

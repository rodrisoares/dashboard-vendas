import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Filters from "./Filters";
import { SEM_ANO } from "@/features/vendas/utils/vendas";

// Fábrica de props agrupadas para o Filters, com overrides por teste
const criarProps = (over = {}) => ({
  visualizacao: {
    tipo: "bar",
    onTipoChange: vi.fn(),
    comparar: false,
    onCompararChange: vi.fn(),
    ...over.visualizacao,
  },
  anos: [SEM_ANO, 2023, 2024],
  unico: {
    mostrarMedia: false,
    onMostrarMediaChange: vi.fn(),
    ...over.unico,
  },
  comparacao: { anos: [], onToggle: vi.fn(), ...over.comparacao },
  meta: "",
  onMetaChange: vi.fn(),
});

describe("Filters", () => {
  it("renderiza os tipos de visualização, incluindo Lista", () => {
    render(<Filters {...criarProps()} />);
    expect(screen.getByRole("button", { name: "Barra" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Linha" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rosca" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lista" })).toBeInTheDocument();
  });

  it("não exibe o seletor de período (fica na toolbar do dashboard)", () => {
    render(<Filters {...criarProps()} />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("lista os anos como chips no modo comparativo", () => {
    render(<Filters {...criarProps({ visualizacao: { comparar: true } })} />);
    expect(screen.getByRole("button", { name: "Sem ano" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "2024" })).toBeInTheDocument();
  });

  it("seleciona o modo Lista ao clicar", async () => {
    const onTipoChange = vi.fn();
    render(<Filters {...criarProps({ visualizacao: { onTipoChange } })} />);
    await userEvent.click(screen.getByRole("button", { name: "Lista" }));
    expect(onTipoChange).toHaveBeenCalledWith("lista");
  });

  it("oculta Rosca no modo comparativo mas mantém Lista", () => {
    render(<Filters {...criarProps({ visualizacao: { comparar: true } })} />);
    expect(screen.queryByRole("button", { name: "Rosca" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lista" })).toBeInTheDocument();
  });

  it("no limite de anos, só permite desmarcar", () => {
    const anos = Array.from({ length: 11 }, (_, i) => 2014 + i);
    const props = criarProps({
      visualizacao: { comparar: true },
      comparacao: { anos: anos.slice(1) },
    });
    render(<Filters {...props} anos={anos} />);
    expect(screen.getByRole("button", { name: "2014" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "2024" })).toBeEnabled();
    expect(screen.getByText("Até 10 anos por vez")).toBeInTheDocument();
  });
});

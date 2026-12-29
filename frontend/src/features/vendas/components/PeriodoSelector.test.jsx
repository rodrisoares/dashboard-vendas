import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PeriodoSelector from "./PeriodoSelector";
import { SEM_ANO } from "@/features/vendas/utils/vendas";

const criarProps = (over = {}) => ({
  anos: [SEM_ANO, 2023, 2024],
  ano: 2024,
  onAnoChange: vi.fn(),
  mesInicial: 1,
  mesFinal: 3,
  onMesInicialChange: vi.fn(),
  onMesFinalChange: vi.fn(),
  mesesDisponiveis: [1, 2, 3],
  ...over,
});

describe("PeriodoSelector", () => {
  it('exibe "Sem ano" como opção para registros sem ano', () => {
    render(<PeriodoSelector {...criarProps()} />);
    expect(screen.getByRole("option", { name: "Sem ano" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "2024" })).toBeInTheDocument();
  });

  it("avisa a troca de ano com o valor numérico", async () => {
    const onAnoChange = vi.fn();
    render(<PeriodoSelector {...criarProps({ onAnoChange })} />);
    await userEvent.selectOptions(screen.getByLabelText("Ano"), "2023");
    expect(onAnoChange).toHaveBeenCalledWith(2023);
  });

  it("desabilita meses que invertem o intervalo", () => {
    render(<PeriodoSelector {...criarProps({ mesInicial: 2, mesFinal: 2 })} />);
    const de = screen.getByLabelText("De");
    const ate = screen.getByLabelText("até");
    expect(within(de).getByRole("option", { name: "Mar" })).toBeDisabled();
    expect(within(ate).getByRole("option", { name: "Jan" })).toBeDisabled();
  });
});

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { INTERVALO_AUTO_REFRESH } from "@/config/constants";
import Dashboard from "./Dashboard";
import { renderComProviders } from "@/test/utils";

// O jsdom não tem canvas; o gráfico em si é coberto em SalesChart.test.jsx.
vi.mock("react-chartjs-2", () => ({
  Bar: () => null,
  Line: () => null,
  Doughnut: () => null,
}));

// 2024 tem lançamentos só de Janeiro a Março; 2023 existe para a comparação
// ano-a-ano dos cards.
const PERIODOS = [
  { ano: 2023, meses: [1, 2, 3] },
  { ano: 2024, meses: [1, 2, 3] },
];

const RESUMO = [
  { ano: 2024, mes: 1, total: 100, quantidade: 1 },
  { ano: 2024, mes: 2, total: 200, quantidade: 1 },
  { ano: 2024, mes: 3, total: 300, quantidade: 1 },
];

let chamadas;

const responder = (url) => {
  if (url.includes("/vendas/periodos")) return PERIODOS;
  if (url.includes("/vendas/resumo")) return RESUMO;
  return []; // /metas
};

beforeEach(() => {
  chamadas = [];
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn((url) => {
      chamadas.push(url);
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(responder(url)),
      });
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

const chamadasDeResumo = () =>
  chamadas.filter((u) => u.includes("/vendas/resumo"));

describe("Dashboard — projeção e meta", () => {
  it("busca o ano inteiro para a projeção, mesmo com a tela filtrada", async () => {
    renderComProviders(<Dashboard />, { rota: "/?ano=2024&de=1&ate=2" });
    await waitFor(() => {
      for (const ano of [2023, 2024]) {
        expect(
          chamadasDeResumo().some(
            (u) => u.includes(`ano=${ano}`) && u.includes("de=1") && u.includes("ate=12")
          )
        ).toBe(true);
      }
    });
  });
});

describe("Dashboard — atalhos e horário", () => {
  it("aplica o atalho de período e o marca como ativo", async () => {
    renderComProviders(<Dashboard />, { rota: "/?ano=2024&de=2&ate=2" });
    const atalho = await screen.findByRole("button", { name: "1º semestre" });
    expect(atalho).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(atalho);
    await waitFor(() => expect(atalho).toHaveAttribute("aria-pressed", "true"));
    expect(screen.getByLabelText("De")).toHaveValue("1");
    expect(screen.getByLabelText("até")).toHaveValue("3");
    // 2024 não tem lançamentos de julho em diante.
    expect(screen.getByRole("button", { name: "2º semestre" })).toBeDisabled();
  });

  it("mostra quando os dados foram atualizados", async () => {
    renderComProviders(<Dashboard />);
    expect(await screen.findByText(/Atualizado às \d{2}:\d{2}/)).toBeInTheDocument();
  });
});

describe("Dashboard — atualização automática", () => {
  afterEach(() => vi.useRealTimers());

  it("reconsulta também os períodos, para um mês novo aparecer sozinho", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const buscasDePeriodos = () =>
      chamadas.filter((u) => u.includes("/vendas/periodos")).length;

    renderComProviders(<Dashboard />);
    await screen.findByText("R$ 600,00");
    const antes = buscasDePeriodos();

    fireEvent.click(
      screen.getByRole("button", { name: /atualização automática/i })
    );
    await act(() => vi.advanceTimersByTimeAsync(INTERVALO_AUTO_REFRESH + 100));

    expect(buscasDePeriodos()).toBeGreaterThan(antes);
  });
});

describe("Dashboard — busca só o período em tela", () => {
  it("consulta os períodos disponíveis para montar os seletores", async () => {
    renderComProviders(<Dashboard />);
    await waitFor(() =>
      expect(chamadas.some((u) => u.includes("/api/v1/vendas/periodos"))).toBe(true)
    );
  });

  it("pede o resumo recortado por ano e faixa de meses", async () => {
    renderComProviders(<Dashboard />);

    await waitFor(() => {
      const recortada = chamadasDeResumo().some(
        (u) => u.includes("ano=2024") && u.includes("de=1") && u.includes("ate=3")
      );
      expect(recortada).toBe(true);
    });
  });

  it("nunca baixa o resumo completo (sem filtro de ano)", async () => {
    // Era o comportamento antigo: uma requisição trazia todos os anos e todos
    // os meses, e o navegador descartava quase tudo. É o ponto do recorte no
    // servidor — se alguém reintroduzir a busca ampla, este teste quebra.
    renderComProviders(<Dashboard />);

    await waitFor(() => expect(chamadasDeResumo().length).toBeGreaterThan(0));

    for (const url of chamadasDeResumo()) {
      expect(url).toMatch(/[?&]ano=/);
    }
  });

  it("busca também o ano anterior, no mesmo recorte, para a variação dos cards", async () => {
    renderComProviders(<Dashboard />);

    await waitFor(() => {
      const anterior = chamadasDeResumo().some(
        (u) => u.includes("ano=2023") && u.includes("de=1") && u.includes("ate=3")
      );
      expect(anterior).toBe(true);
    });
  });

  it("renderiza os indicadores com os dados do recorte", async () => {
    renderComProviders(<Dashboard />);
    // Total de 100 + 200 + 300
    expect(await screen.findByText("R$ 600,00")).toBeInTheDocument();
  });
});

describe("Dashboard — metas", () => {
  const META = { _id: "m1", ano: 2024, mes: null, valor: 1200 };
  const escritas = () =>
    fetch.mock.calls.filter(([, opcoes]) => (opcoes?.method ?? "GET") !== "GET");
  const comMeta = () =>
    fetch.mockImplementation((url) => {
      chamadas.push(url);
      const corpo = url.includes("/metas") ? [META] : responder(url);
      return Promise.resolve({ ok: true, status: 200, json: async () => corpo });
    });

  it.each(["abc", "-5"])("recusa %s em vez de remover a meta anual", async (texto) => {
    comMeta();
    renderComProviders(<Dashboard />);
    fireEvent.click(await screen.findByRole("button", { name: /%/ }));
    const campo = screen.getByLabelText("Meta anual (R$)");
    fireEvent.change(campo, { target: { value: texto } });
    fireEvent.keyDown(campo, { key: "Enter" });

    expect(await screen.findByText(/Informe um valor válido/)).toBeInTheDocument();
    expect(campo).toHaveValue(texto);
    expect(escritas()).toHaveLength(0);
  });

  it("recarrega as metas pelo botão Atualizar", async () => {
    renderComProviders(<Dashboard />);
    await screen.findByText("R$ 600,00");
    const buscas = () => chamadas.filter((u) => u.includes("/metas")).length;
    const antes = buscas();
    fireEvent.click(screen.getByRole("button", { name: "Atualizar" }));
    await waitFor(() => expect(buscas()).toBeGreaterThan(antes));
  });
});

describe("Dashboard — sem números para mostrar", () => {
  it("não mostra cards zerados quando a API recusa a consulta", async () => {
    fetch.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ error: "Falhou." }),
    });
    renderComProviders(<Dashboard />);
    expect(
      await screen.findByText(/Falhou/, {}, { timeout: 4000 })
    ).toBeInTheDocument();
    expect(screen.queryByText("Total Vendido")).not.toBeInTheDocument();
  });

  it("pede um ano quando o comparativo fica sem nenhum", async () => {
    renderComProviders(<Dashboard />, { rota: "/?comparar=1" });
    expect(await screen.findByText("Nenhum ano selecionado")).toBeInTheDocument();
  });

  it("não oferece meta para registros sem ano", async () => {
    fetch.mockImplementation((url) =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: async () => {
          if (url.includes("/periodos")) return [{ ano: null, meses: [1] }];
          if (url.includes("/resumo")) return [{ ano: null, mes: 1, total: 50 }];
          return [];
        },
      })
    );
    renderComProviders(<Dashboard />);
    expect((await screen.findAllByText("R$ 50,00")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Definir meta")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mais ações" }));
    expect(screen.queryByRole("menuitem", { name: "Metas mensais" })).toBeNull();
  });
});

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { useMemo } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { useFiltrosVendas } from "./useFiltrosVendas";
import { STORAGE } from "@/config/constants";
import { SEM_ANO } from "@/features/vendas/utils/vendas";

const PERIODOS = [
  { ano: 2022, meses: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
  { ano: 2023, meses: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
  { ano: 2024, meses: [3, 4, 5, 6] }, // ano parcial, de propósito
];

/**
 * Renderiza o hook dentro de um router e expõe a URL atual junto, já que
 * manter a query string sincronizada é metade do trabalho deste hook.
 */
const renderizar = ({ rota = "/", periodos = PERIODOS, opcoes } = {}) =>
  renderHook(
    () => ({
      f: useFiltrosVendas(periodos, opcoes),
      location: useLocation(),
    }),
    {
      wrapper: ({ children }) => (
        <MemoryRouter initialEntries={[rota]}>{children}</MemoryRouter>
      ),
    }
  );

const params = (resultado) => new URLSearchParams(resultado.current.location.search);

beforeEach(() => localStorage.clear());
afterEach(() => localStorage.clear());

describe("useFiltrosVendas — anos e meses disponíveis", () => {
  it("deriva os anos dos períodos, em ordem", () => {
    const { result } = renderizar();
    expect(result.current.f.anos).toEqual([2022, 2023, 2024]);
  });

  it("seleciona o ano mais recente quando a URL não diz qual", () => {
    const { result } = renderizar();
    expect(result.current.f.ano).toBe(2024);
  });

  it("expõe só os meses que o ano selecionado realmente tem", () => {
    const { result } = renderizar();
    expect(result.current.f.mesesDisponiveis).toEqual([3, 4, 5, 6]);
  });

  it("ajusta o intervalo ao ano parcial em vez de deixar Jan–Dez", async () => {
    const { result } = renderizar();
    await waitFor(() => {
      expect(result.current.f.mesDe).toBe(3);
      expect(result.current.f.mesAte).toBe(6);
    });
  });

  it("reseta o intervalo ao trocar de ano", async () => {
    const { result } = renderizar();
    await waitFor(() => expect(result.current.f.mesDe).toBe(3));

    act(() => result.current.f.setAno(2023));
    await waitFor(() => {
      expect(result.current.f.mesDe).toBe(1);
      expect(result.current.f.mesAte).toBe(12);
    });
  });

  it("corrige uma seleção que sai do intervalo do ano", async () => {
    const { result } = renderizar({ rota: "/?ano=2024&de=1&ate=12" });
    // 2024 só tem Mar–Jun: o intervalo pedido pela URL é recortado.
    await waitFor(() => {
      expect(result.current.f.mesDe).toBe(3);
      expect(result.current.f.mesAte).toBe(6);
    });
  });

  it("não quebra quando ainda não há períodos carregados", () => {
    const { result } = renderizar({ periodos: [] });
    expect(result.current.f.ano).toBeNull();
    expect(result.current.f.anos).toEqual([]);
    expect(result.current.f.mesesDisponiveis).toEqual([]);
  });
});

describe("useFiltrosVendas — recorte para a consulta", () => {
  it("normaliza um intervalo invertido pelo usuário", async () => {
    const { result } = renderizar({ rota: "/?ano=2023&de=1&ate=12" });
    await waitFor(() => expect(result.current.f.ano).toBe(2023));

    act(() => {
      result.current.f.setMesInicial(9);
      result.current.f.setMesFinal(2);
    });

    // Quem consome o recorte recebe sempre de <= ate.
    expect(result.current.f.mesDe).toBe(2);
    expect(result.current.f.mesAte).toBe(9);
  });

  it("aponta o ano anterior para a comparação ano-a-ano", async () => {
    const { result } = renderizar({ rota: "/?ano=2023" });
    await waitFor(() => expect(result.current.f.ano).toBe(2023));
    expect(result.current.f.anoAnterior).toBe(2022);
  });

  it("não tenta comparar o sentinela 'Sem ano' com um ano anterior", async () => {
    const { result } = renderizar({
      periodos: [{ ano: SEM_ANO, meses: [1, 2] }],
    });
    await waitFor(() => expect(result.current.f.ano).toBe(SEM_ANO));
    expect(result.current.f.anoAnterior).toBeNull();
  });
});

describe("useFiltrosVendas — URL como fonte da verdade", () => {
  it("lê os filtros da query string na montagem", () => {
    const { result } = renderizar({
      rota: "/?ano=2023&de=2&ate=5&tipo=line&media=1",
    });
    const { f } = result.current;
    expect(f.ano).toBe(2023);
    expect(f.mesInicial).toBe(2);
    expect(f.mesFinal).toBe(5);
    expect(f.tipo).toBe("line");
    expect(f.mostrarMedia).toBe(true);
  });

  it("lê o modo comparativo e os anos comparados", () => {
    const { result } = renderizar({ rota: "/?comparar=1&anos=2022,2024" });
    expect(result.current.f.comparar).toBe(true);
    expect(result.current.f.anosComparacao).toEqual([2022, 2024]);
  });

  it("espelha as mudanças de volta na URL", async () => {
    const { result } = renderizar({ rota: "/?ano=2023&de=1&ate=12" });
    await waitFor(() => expect(result.current.f.ano).toBe(2023));

    act(() => result.current.f.setMostrarMedia(true));

    await waitFor(() => expect(params(result).get("media")).toBe("1"));
    expect(params(result).get("ano")).toBe("2023");
  });

  it("mantém o tipo fora da URL quando ele é o padrão", async () => {
    const { result } = renderizar({ opcoes: { graficoPadrao: "bar" } });
    await waitFor(() => expect(params(result).has("ano")).toBe(true));
    // Sem isto, a preferência de gráfico padrão nunca valeria numa visita
    // limpa: a URL sempre traria o tipo antigo.
    expect(params(result).has("tipo")).toBe(false);

    act(() => result.current.f.setTipo("pie"));
    await waitFor(() => expect(params(result).get("tipo")).toBe("pie"));
  });
});

describe("useFiltrosVendas — tipo de gráfico inválido", () => {
  it("usa o gráfico padrão quando a URL traz um tipo desconhecido", () => {
    const { result } = renderizar({
      rota: "/?tipo=xyz",
      opcoes: { graficoPadrao: "line" },
    });
    expect(result.current.f.tipo).toBe("line");
  });

  it("usa o gráfico padrão quando o tipo salvo é desconhecido", () => {
    localStorage.setItem(STORAGE.filtros, JSON.stringify({ tipo: "xyz" }));
    const { result } = renderizar();
    expect(result.current.f.tipo).toBe("bar");
  });
});

describe("useFiltrosVendas — mês novo no ano em tela", () => {
  const comMesNovo = (rota) => {
    const { result, rerender } = renderHook(
      ({ meses }) => {
        const periodos = useMemo(() => [{ ano: 2024, meses }], [meses]);
        return useFiltrosVendas(periodos);
      },
      {
        initialProps: { meses: [1, 2, 3] },
        wrapper: ({ children }) => (
          <MemoryRouter initialEntries={[rota]}>{children}</MemoryRouter>
        ),
      }
    );
    rerender({ meses: [1, 2, 3, 4] });
    return result;
  };

  it("inclui o mês novo quando o ano inteiro estava em tela", async () => {
    const result = comMesNovo("/?ano=2024&de=1&ate=3");
    await waitFor(() => expect(result.current.mesAte).toBe(4));
    expect(result.current.mesDe).toBe(1);
  });

  it("preserva um recorte escolhido pelo usuário", async () => {
    const result = comMesNovo("/?ano=2024&de=2&ate=3");
    await waitFor(() => expect(result.current.mesesDisponiveis).toContain(4));
    expect([result.current.mesDe, result.current.mesAte]).toEqual([2, 3]);
  });
});

describe("useFiltrosVendas — última seleção salva", () => {
  it("restaura os filtros salvos quando a URL vem limpa", () => {
    localStorage.setItem(
      STORAGE.filtros,
      JSON.stringify({
        tipo: "line",
        ano: 2022,
        mesInicial: 4,
        mesFinal: 8,
        comparar: false,
        anosComparacao: [],
        mostrarMedia: true,
      })
    );

    const { result } = renderizar({ rota: "/" });
    expect(result.current.f.tipo).toBe("line");
    expect(result.current.f.ano).toBe(2022);
    expect(result.current.f.mostrarMedia).toBe(true);
  });

  it("dá precedência à URL sobre o que está salvo", () => {
    localStorage.setItem(
      STORAGE.filtros,
      JSON.stringify({ tipo: "line", ano: 2022, mesInicial: 1, mesFinal: 12 })
    );

    const { result } = renderizar({ rota: "/?ano=2023" });
    // A URL é o que torna a view compartilhável: ela manda.
    expect(result.current.f.ano).toBe(2023);
  });

  it("ignora um localStorage corrompido em vez de quebrar a tela", () => {
    localStorage.setItem(STORAGE.filtros, "{isso não é json");
    const { result } = renderizar({ rota: "/" });
    expect(result.current.f.ano).toBe(2024); // caiu no padrão
  });
});

describe("useFiltrosVendas — modo comparativo", () => {
  it("pré-seleciona os dois anos mais recentes ao ligar a comparação", () => {
    const { result } = renderizar();
    act(() => result.current.f.alternarComparar(true));

    expect(result.current.f.comparar).toBe(true);
    expect(result.current.f.anosComparacao).toEqual([2023, 2024]);
  });

  it("troca rosca por barra ao comparar (a rosca não representa várias séries)", () => {
    const { result } = renderizar({ rota: "/?tipo=pie" });
    expect(result.current.f.tipo).toBe("pie");

    act(() => result.current.f.alternarComparar(true));
    expect(result.current.f.tipo).toBe("bar");
  });

  it("adiciona e remove anos da comparação, mantendo a ordem", () => {
    const { result } = renderizar({ rota: "/?comparar=1&anos=2024" });

    act(() => result.current.f.alternarAnoComparacao(2022));
    expect(result.current.f.anosComparacao).toEqual([2022, 2024]);

    act(() => result.current.f.alternarAnoComparacao(2024));
    expect(result.current.f.anosComparacao).toEqual([2022]);
  });
});

describe("useFiltrosVendas — seleção que os dados não sustentam", () => {
  it("não mostra rosca no comparativo, nem quando ela é o gráfico padrão", () => {
    const { result } = renderizar({
      rota: "/?comparar=1&anos=2023,2024",
      opcoes: { graficoPadrao: "pie" },
    });
    expect(result.current.f.tipo).toBe("bar");

    act(() => result.current.f.alternarComparar(false));
    expect(result.current.f.tipo).toBe("pie");
  });

  it("tira da comparação anos sem lançamentos e registros sem ano", () => {
    const { result } = renderizar({
      rota: "/?comparar=1&anos=0,2019,2023,2024",
      periodos: [{ ano: SEM_ANO, meses: [1] }, ...PERIODOS],
    });
    expect(result.current.f.anosComparacao).toEqual([2023, 2024]);
    expect(result.current.f.anosComparaveis).toEqual([2022, 2023, 2024]);
  });

  it("compara no máximo dez anos, os mais recentes", () => {
    const anos = Array.from({ length: 12 }, (_, i) => 2013 + i);
    const { result } = renderizar({
      rota: `/?comparar=1&anos=${anos.join()}`,
      periodos: anos.map((ano) => ({ ano, meses: [1] })),
    });
    expect(result.current.f.anosComparacao).toEqual(anos.slice(2));
  });

  it.each([
    ["de=2&ate=5", [3, 5]], // fevereiro não tem lançamento
    ["de=1&ate=4", [1, 3]], // nem abril
    ["de=2&ate=2", [1, 6]], // nada no recorte: ano inteiro
  ])("ajusta %s aos meses com lançamento", async (query, esperado) => {
    const { result } = renderizar({
      rota: `/?ano=2024&${query}`,
      periodos: [{ ano: 2024, meses: [1, 3, 5, 6] }],
    });
    await waitFor(() =>
      expect([result.current.f.mesInicial, result.current.f.mesFinal]).toEqual(esperado)
    );
  });
});

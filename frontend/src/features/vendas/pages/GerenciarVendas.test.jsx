import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import GerenciarVendas from "./GerenciarVendas";
import { renderComProviders } from "@/test/utils";

const anoAtual = new Date().getFullYear();

const VENDAS = [
  { _id: "v1", mes: 3, ano: 2024, valorVendido: 1000, updatedAt: "2024-04-02T12:00:00.000Z" },
  { _id: "v2", mes: 4, ano: 2024, valorVendido: 2000 },
];

let chamadas;

const responder = (url, opcoes) => {
  if (url.includes("/metas")) {
    return [
      { ano: 2024, mes: null, valor: 48000 }, // 4.000 por mês
      { ano: 2024, mes: 3, valor: 2000 },
    ];
  }
  if (url.includes("/vendas/resumo")) {
    return [
      { ano: 2024, mes: 3, total: 2500, quantidade: 2 },
      { ano: 2024, mes: 4, total: 2000, quantidade: 1 },
    ];
  }
  if (url.includes("/vendas/periodos")) return [{ ano: 2024, meses: [3, 4] }];
  if (opcoes?.method === "DELETE") {
    return url.includes("/vendas/lote") ? { removidas: 2 } : {};
  }
  if (url.includes("/vendas")) {
    return {
      dados: VENDAS,
      paginacao: {
        total: 2,
        pagina: 1,
        limite: 10,
        totalPaginas: 1,
        temAnterior: false,
        temProxima: false,
      },
      valorTotal: 9876,
      valorMedio: 4938,
      totaisPorAno: [{ ano: 2024, total: 9876, quantidade: 7 }],
    };
  }
  return [];
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  chamadas = [];
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn((url, opcoes) => {
      chamadas.push({ url, metodo: opcoes?.method ?? "GET", corpo: opcoes?.body });
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(responder(url, opcoes)),
      });
    })
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const usuario = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

const deletes = () => chamadas.filter((c) => c.metodo === "DELETE");

const linhaDe = async (texto) => {
  const celula = await screen.findByText(texto);
  return celula.closest("tr");
};

describe("GerenciarVendas — exclusão com desfazer", () => {
  it("esconde a linha na hora, mas não envia nada ainda", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });

    const linha = await linhaDe("Mar 2024");
    await user.click(within(linha).getByRole("button", { name: /Excluir/ }));

    expect(screen.queryByText("Mar 2024")).not.toBeInTheDocument();
    // Nada foi ao servidor: a janela de arrependimento ainda está aberta.
    expect(deletes()).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Desfazer" })).toBeInTheDocument();
  });

  it("desfazer traz a linha de volta sem nunca chamar a API", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });

    const linha = await linhaDe("Mar 2024");
    await user.click(within(linha).getByRole("button", { name: /Excluir/ }));
    await user.click(screen.getByRole("button", { name: "Desfazer" }));

    expect(await screen.findByText("Mar 2024")).toBeInTheDocument();
    // Este é o ponto de adiar a requisição: desfazer não precisa recriar nada,
    // porque nada chegou a ser excluído.
    expect(deletes()).toHaveLength(0);
  });

  it("envia o DELETE quando a janela de arrependimento expira", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });

    const linha = await linhaDe("Mar 2024");
    await user.click(within(linha).getByRole("button", { name: /Excluir/ }));

    await vi.advanceTimersByTimeAsync(5000);

    await waitFor(() => expect(deletes()).toHaveLength(1));
    expect(deletes()[0].url).toContain("/vendas/v1");
  });

  it("exclui só o registro escolhido", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });

    const linha = await linhaDe("Abr 2024");
    await user.click(within(linha).getByRole("button", { name: /Excluir/ }));

    expect(screen.queryByText("Abr 2024")).not.toBeInTheDocument();
    expect(screen.getByText("Mar 2024")).toBeInTheDocument();

    await vi.advanceTimersByTimeAsync(5000);
    await waitFor(() => expect(deletes()[0].url).toContain("/vendas/v2"));
  });
});

describe("GerenciarVendas — estado da view na URL", () => {
  it("lê a ordenação da query string", async () => {
    renderComProviders(<GerenciarVendas />, {
      rota: "/gerenciar?sort=valorVendido&order=asc",
    });

    await waitFor(() => {
      const chamada = chamadas.find((c) => c.url.includes("sort=valorVendido"));
      expect(chamada).toBeDefined();
      expect(chamada.url).toContain("order=asc");
    });
  });

  it("lê a página da query string", async () => {
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar?pagina=2" });
    await waitFor(() =>
      expect(chamadas.some((c) => c.url.includes("page=2"))).toBe(true)
    );
  });

  it("grava a ordenação na URL ao clicar no cabeçalho", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });

    await user.click(await screen.findByRole("button", { name: /^Valor/ }));

    // Sem isso, a ordenação escolhida se perdia no F5 — enquanto os filtros
    // do dashboard sempre sobreviveram, por estarem na URL.
    await waitFor(() =>
      expect(
        chamadas.some(
          (c) => c.url.includes("sort=valorVendido") && c.url.includes("order=asc")
        )
      ).toBe(true)
    );
  });

  it("mantém o filtro de mês/ano ao mudar a ordenação", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, {
      rota: `/gerenciar?ano=${anoAtual}&mes=3`,
    });

    await user.click(await screen.findByRole("button", { name: /^Valor/ }));

    await waitFor(() => {
      const ultima = chamadas.filter((c) => c.url.includes("sort=")).pop();
      expect(ultima.url).toContain(`ano=${anoAtual}`);
      expect(ultima.url).toContain("mes=3");
    });
  });
});

describe("GerenciarVendas — colunas", () => {
  it("mostra o percentual da meta do mês e a última alteração", async () => {
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });
    const marco = await linhaDe("Mar 2024");
    // Março tem meta própria (2.000); abril usa um doze avos da anual (4.000).
    expect(await within(marco).findByText("50,0%")).toBeInTheDocument();
    // O relógio dos testes está sempre a mais de 30 dias de abril de 2024.
    expect(within(marco).getByText("02/04/2024")).toHaveAttribute(
      "title",
      expect.stringMatching(/02\/04\/24, \d{2}:\d{2}/)
    );
    expect(within(await linhaDe("Abr 2024")).getByText("50,0%")).toBeInTheDocument();
  });

  it("colore pela meta do mês, somando todos os lançamentos dele", async () => {
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });
    // Março: este lançamento é 50% da meta, mas o mês soma 125%.
    const marco = await linhaDe("Mar 2024");
    expect(
      await within(marco).findByText(/Meta atingida \(mês: 125,0% em 2 lançamentos\)/)
    ).toBeInTheDocument();
    expect(within(await linhaDe("Abr 2024")).getByText("Abaixo da meta")).toBeInTheDocument();
  });

  it("separa por ano, com o subtotal do servidor, só na ordem por período", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });
    const grupo = (await screen.findByText("· 7 registro(s)")).closest("tr");
    expect(grupo).toHaveTextContent(/9\.876,00/);

    await user.click(screen.getByRole("button", { name: /^Valor/ }));
    await waitFor(() =>
      expect(screen.queryByText("· 7 registro(s)")).not.toBeInTheDocument()
    );
  });

  it("ordena pela última alteração", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });
    await user.click(await screen.findByRole("button", { name: "Última alteração" }));
    await waitFor(() =>
      expect(chamadas.some((c) => c.url.includes("sort=updatedAt"))).toBe(true)
    );
  });
});

describe("GerenciarVendas — filtros, itens por página e total", () => {
  const ultimaLista = () =>
    chamadas.filter((c) => c.metodo === "GET" && c.url.includes("sort=")).pop().url;

  it("filtra por ano e mês, voltando à primeira página", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar?pagina=1&limite=25" });
    await screen.findByText("Mar 2024");

    await user.selectOptions(await screen.findByLabelText("Ano"), "2024");
    await user.selectOptions(screen.getByLabelText("Mês"), "Março");

    await waitFor(() => {
      expect(ultimaLista()).toContain("ano=2024");
      expect(ultimaLista()).toContain("mes=3");
      expect(ultimaLista()).toContain("page=1");
      expect(ultimaLista()).toContain("limit=25"); // preservado
    });
  });

  it("filtra pela faixa de valor ao confirmar, e limpa", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });
    await screen.findByText("Mar 2024");

    await user.type(screen.getByLabelText("Valor mínimo (R$)"), "1.500");
    expect(ultimaLista()).not.toContain("valorMin"); // não consulta a cada tecla
    await user.keyboard("{Enter}");
    await waitFor(() => expect(ultimaLista()).toContain("valorMin=1500"));

    await user.click(await screen.findByRole("button", { name: "Limpar filtros" }));
    expect(screen.getByLabelText("Valor mínimo (R$)")).toHaveValue("");
  });

  it("mostra os filtros em chips removíveis e o resumo do que foi filtrado", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, {
      rota: "/gerenciar?ano=2024&valorMin=1500",
    });
    const chips = await screen.findByRole("group", { name: "Filtros aplicados" });
    expect(chips).toHaveTextContent(/2024.*a partir de R\$\s1\.500,00/);
    expect(await screen.findByText("Média por registro")).toBeInTheDocument();
    expect(screen.getByText(/4\.938,00/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Filtros (2)" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remover filtro de ano" }));
    await waitFor(() => expect(ultimaLista()).not.toContain("ano=2024"));
    expect(ultimaLista()).toContain("valorMin=1500");
  });

  it("não consulta com o mínimo maior que o máximo", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar?valorMax=100" });
    await screen.findByText("Mar 2024");

    await user.type(screen.getByLabelText("Valor mínimo (R$)"), "500{Enter}");
    expect(screen.getByText(/não pode ser maior/)).toBeInTheDocument();
    expect(ultimaLista()).not.toContain("valorMin");
  });

  it("muda a quantidade de itens por página", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });
    await user.selectOptions(await screen.findByLabelText("Itens por página"), "50");
    await waitFor(() => expect(ultimaLista()).toContain("limit=50"));
  });

  it("mostra o total de tudo, separado do total da página", async () => {
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });
    expect(await screen.findByText("Total da página")).toBeInTheDocument();
    expect(screen.getByText(/Total geral/)).toHaveTextContent(/9\.876,00/);
  });
});

describe("GerenciarVendas — grade anual", () => {
  it("abre o cadastro no mês vazio clicado", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });
    await user.click(await screen.findByRole("button", { name: "Grade anual" }));

    await user.click(
      await screen.findByRole("button", { name: /Adicionar venda de Mai 2024/ })
    );
    const modal = within(screen.getByRole("dialog"));
    expect(modal.getByLabelText("Mês")).toHaveValue("5");
    expect(modal.getByLabelText("Ano")).toHaveValue(2024);
  });

  it("leva o mês lançado para a lista filtrada", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar?visao=grade" });

    await user.click(await screen.findByRole("button", { name: /^Mar 2024.*2 lançamentos/ }));
    expect(await screen.findByRole("group", { name: "Filtros aplicados" })).toHaveTextContent(
      "2024Março"
    );
    expect(chamadas.some((c) => /ano=2024.*mes=3/.test(c.url))).toBe(true);
  });
});

describe("GerenciarVendas — seleção múltipla e exclusão em lote", () => {
  const marcarTodos = async (user) => {
    await user.click(
      await screen.findByRole("checkbox", { name: /Selecionar todos/ })
    );
  };

  it("mostra a barra de ações ao selecionar registros", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });

    expect(screen.queryByText(/selecionado/)).not.toBeInTheDocument();
    await marcarTodos(user);
    expect(screen.getByText("2 registros selecionados")).toBeInTheDocument();
  });

  it("tira da seleção a linha excluída individualmente", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });
    const linha = await linhaDe("Mar 2024");
    await user.click(screen.getByLabelText(/Selecionar todos/));
    await user.click(within(linha).getByRole("button", { name: /Excluir/ }));
    expect(screen.getByText("1 registro selecionado")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Excluir selecionados/ }));
    expect(
      screen.getByText("Todos os registros desta página foram excluídos.")
    ).toBeInTheDocument();
    // Desfazer a primeira exclusão a salva de verdade: o lote só leva a outra.
    await user.click(screen.getAllByRole("button", { name: "Desfazer" })[0]);
    await vi.advanceTimersByTimeAsync(6000);
    await waitFor(() => expect(deletes()).toHaveLength(1));
    expect(JSON.parse(deletes()[0].corpo)).toEqual({ ids: ["v2"] });
  });

  it("ignora filtros e página inválidos na URL", async () => {
    renderComProviders(<GerenciarVendas />, {
      rota: "/gerenciar?mes=13&ano=2024.5&pagina=1.5",
    });
    await linhaDe("Mar 2024");
    const lista = chamadas.find((c) => /\/vendas\?/.test(c.url)).url;
    expect(lista).toContain("page=1&");
    expect(lista).not.toMatch(/mes=|ano=/);
  });

  it("limpa a seleção pelo botão", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });

    await marcarTodos(user);
    await user.click(screen.getByRole("button", { name: /Limpar seleção/ }));
    expect(screen.queryByText(/selecionado/)).not.toBeInTheDocument();
  });

  it("esconde as linhas e abre a janela de desfazer", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });

    await marcarTodos(user);
    await user.click(screen.getByRole("button", { name: /Excluir selecionados/ }));

    expect(screen.queryByText("Mar 2024")).not.toBeInTheDocument();
    expect(screen.queryByText("Abr 2024")).not.toBeInTheDocument();
    expect(deletes()).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Desfazer" })).toBeInTheDocument();
  });

  it("desfazer devolve todas as linhas sem chamar a API", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });

    await marcarTodos(user);
    await user.click(screen.getByRole("button", { name: /Excluir selecionados/ }));
    await user.click(screen.getByRole("button", { name: "Desfazer" }));

    expect(await screen.findByText("Mar 2024")).toBeInTheDocument();
    expect(screen.getByText("Abr 2024")).toBeInTheDocument();
    expect(deletes()).toHaveLength(0);
  });

  it("envia UMA requisição com todos os ids quando a janela expira", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });

    await marcarTodos(user);
    await user.click(screen.getByRole("button", { name: /Excluir selecionados/ }));
    await vi.advanceTimersByTimeAsync(5000);

    await waitFor(() => expect(deletes()).toHaveLength(1));

    // Um DELETE por linha esgotaria a cota de escrita numa seleção grande —
    // o mesmo problema que o lote de metas resolveu.
    const chamada = deletes()[0];
    expect(chamada.url).toContain("/vendas/lote");
    expect(JSON.parse(chamada.corpo)).toEqual({ ids: ["v1", "v2"] });
  });

  it("limpa a seleção ao trocar de ordenação", async () => {
    const user = usuario();
    renderComProviders(<GerenciarVendas />, { rota: "/gerenciar" });

    await marcarTodos(user);
    expect(screen.getByText("2 registros selecionados")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Valor/ }));

    // A seleção fala de linhas em tela; reordenar troca essas linhas, e
    // excluir em lote o que o usuário não está mais vendo seria uma surpresa.
    await waitFor(() =>
      expect(screen.queryByText(/selecionado/)).not.toBeInTheDocument()
    );
  });
});

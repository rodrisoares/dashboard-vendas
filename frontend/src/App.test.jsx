import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "@/App";
import { renderComProviders } from "@/test/utils";

// A API não existe no ambiente de teste; os hooks (React Query) tratam a
// falha e caem no estado de erro/vazio. O objetivo é garantir que a árvore
// renderiza sem lançar exceções em cada rota.
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("sem API no teste")))
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("App (rotas)", () => {
  it("renderiza o cabeçalho e a navegação", () => {
    renderComProviders(<App />, { rota: "/" });
    expect(screen.getByText("Dashboard de Vendas")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Dashboard/ })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Gerenciar vendas/ })
    ).toBeInTheDocument();
  });

  // As rotas são carregadas sob demanda (React.lazy), então o conteúdo da
  // página aparece um tick depois do cabeçalho — daí os findBy*. O primeiro
  // deles também paga a transformação do chunk pelo Vite, que pode passar do
  // 1s padrão do Testing Library.
  const ESPERA_CHUNK = { timeout: 5000 };
  it("renderiza a página de gerenciamento com o botão de adicionar", async () => {
    renderComProviders(<App />, { rota: "/gerenciar" });
    expect(
      await screen.findByRole("button", { name: /Adicionar venda/ }, ESPERA_CHUNK)
    ).toBeInTheDocument();
  });

  it("abre o modal de cadastro ao clicar em Adicionar venda", async () => {
    renderComProviders(<App />, { rota: "/gerenciar" });
    await userEvent.click(
      await screen.findByRole("button", { name: /Adicionar venda/ }, ESPERA_CHUNK)
    );
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent("Valor vendido");
  });

  it("nomeia o diálogo pelo título que está na tela (aria-labelledby)", async () => {
    renderComProviders(<App />, { rota: "/gerenciar" });
    await userEvent.click(
      await screen.findByRole("button", { name: /Adicionar venda/ }, ESPERA_CHUNK)
    );

    // O nome acessível vem do <h2> do conteúdo, e não de um aria-label
    // separado que poderia divergir do texto visível.
    const dialog = await screen.findByRole("dialog");
    const id = dialog.getAttribute("aria-labelledby");
    expect(id).toBeTruthy();
    expect(document.getElementById(id)).toHaveTextContent("Adicionar venda");
  });

  it("mostra a página 404 numa rota desconhecida, com saída para o início", () => {
    renderComProviders(<App />, { rota: "/nao-existe" });
    expect(
      screen.getByRole("heading", { name: "Página não encontrada" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir para o dashboard" })
    ).toHaveAttribute("href", "/");
  });

  it("alterna o tema ao clicar no botão", async () => {
    renderComProviders(<App />, { rota: "/" });
    const botao = screen.getByRole("button", { name: /tema/i });
    const antes = document.documentElement.dataset.theme;
    await userEvent.click(botao);
    expect(document.documentElement.dataset.theme).not.toBe(antes);
  });
});
